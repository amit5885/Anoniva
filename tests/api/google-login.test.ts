import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";
import { encode, type JWT } from "next-auth/jwt";
import UserModel from "@/model/User";
import { createGoogleSignupToken, readGoogleSignupToken } from "@/lib/googleSignup";
import { createUser, jsonRequest, PASSWORD } from "../setup/helpers";
import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import { POST as signupRoute } from "@/app/api/google-signup/route";

type Callbacks = Required<NonNullable<typeof authOptions.callbacks>>;
const callbacks = authOptions.callbacks as Callbacks;
const account = { provider: "google", type: "oauth", providerAccountId: "g-1" };

const googleSignIn = (email: string | undefined, email_verified = true) =>
  callbacks.signIn({
    account,
    profile: { sub: "g-1", email, email_verified },
    user: { id: "g-1", email },
  } as unknown as Parameters<Callbacks["signIn"]>[0]);

const googleToken = (email: string) =>
  callbacks.jwt({
    account,
    user: { id: "g-1", email },
    token: { sub: "g-1", email, name: "Real Name", picture: "https://g/x.png" },
  } as unknown as Parameters<Callbacks["jwt"]>[0]);

const signup = async (body: unknown) => {
  const res = await signupRoute(jsonRequest(body));
  return { status: res.status, message: (await res.json()).message as string };
};
const tokenFor = createGoogleSignupToken;

describe("logging in with Google", () => {
  it("logs in to the verified account with that email", async () => {
    const user = await createUser({ sessionVersion: 2 });
    expect(await googleSignIn("alice@example.com")).toBe(true);
    const token = await googleToken("alice@example.com");
    expect(token).toMatchObject({
      sub: String(user._id),
      email: "alice@example.com",
      username: "alice",
      sessionVersion: 2,
    });
    expect(JSON.stringify(token)).not.toMatch(/Real Name|picture/);
    const later = { token } as Parameters<Callbacks["jwt"]>[0];
    await expect(callbacks.jwt(later)).resolves.toEqual(token);
  });

  it("asks a new or unverified email to choose a username", async () => {
    await createUser({ isVerified: false });
    for (const email of ["new@example.com", "alice@example.com"]) {
      const url = String(await googleSignIn(email));
      expect(url).toMatch(/^\/choose-username\?token=[\w.-]+$/);
      expect(await readGoogleSignupToken(url.split("token=")[1])).toBe(email);
      await expect(googleToken(email)).rejects.toThrow("No account");
    }
  });

  it("refuses an email Google hasn't confirmed", async () => {
    await createUser();
    expect(await googleSignIn("alice@example.com", false)).toBe(false);
    expect(await googleSignIn(undefined)).toBe(false);
  });

  it("refuses the login when the database is down", async () => {
    const query = vi.spyOn(UserModel, "findOne").mockImplementation(() => {
      throw new Error("db down");
    });
    try {
      expect(await googleSignIn("alice@example.com")).toBe(false);
    } finally {
      query.mockRestore();
    }
  });
});

describe("POST /api/google-signup", () => {
  it("creates a verified account for the confirmed email", async () => {
    const token = await tokenFor("bob@example.com");
    expect((await signup({ username: "bob", token })).status).toBe(201);
    expect(await UserModel.findOne({ username: "bob" }).lean()).toMatchObject({
      email: "bob@example.com",
      isVerified: true,
      isAcceptingMessages: true,
      emailAlerts: true,
    });
    expect(await googleSignIn("bob@example.com")).toBe(true);
    expect((await signup({ username: "bob2", token })).status).toBe(400);
    expect(await UserModel.countDocuments()).toBe(1);
  });

  it("takes over an unfinished signup and its password", async () => {
    await createUser({ isVerified: false });
    const token = await tokenFor("alice@example.com");
    expect((await signup({ username: "alice2", token })).status).toBe(201);
    const users = await UserModel.find().lean();
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ username: "alice2", isVerified: true });
    expect(await bcrypt.compare(PASSWORD, users[0].password)).toBe(false);
  });

  it("refuses taken, reserved and invalid usernames", async () => {
    await createUser();
    await createUser({
      username: "carol",
      email: "carol@example.com",
      isVerified: false,
    });
    const token = await tokenFor("bob@example.com");
    for (const username of ["alice", "carol", "a", "bad name", { $ne: null }]) {
      expect((await signup({ username, token })).status).toBe(400);
    }
    expect(await UserModel.countDocuments()).toBe(2);
  });

  it("refuses made-up, expired and login tokens", async () => {
    const secret = process.env.NEXTAUTH_SECRET!;
    const token: JWT = { email: "bob@example.com" };
    const bad = [
      "made-up",
      { $ne: null },
      await encode({ token, secret }),
      await encode({ token, secret, salt: "google-signup", maxAge: -60 }),
      await encode({ token, secret: "other", salt: "google-signup" }),
    ];
    for (const token of bad) {
      expect((await signup({ username: "bob", token })).status).toBe(400);
    }
    expect(await UserModel.countDocuments()).toBe(0);
  });
});
