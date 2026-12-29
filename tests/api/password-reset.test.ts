import bcrypt from "bcryptjs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "react-email";
import type { JWT } from "next-auth/jwt";
import type { CredentialsConfig } from "next-auth/providers/credentials";
import UserModel from "@/model/User";
import { createUser, jsonRequest, PASSWORD } from "../setup/helpers";

const { sendEmail, pending } = vi.hoisted(() => ({
  sendEmail: vi.fn(),
  pending: [] as Promise<void>[],
}));
vi.mock("@/lib/resend", () => ({ resend: { emails: { send: sendEmail } } }));
// `after` works only inside a running Next.js server.
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (task: () => Promise<void>) => void pending.push(task()),
}));

import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import { POST as forgotRoute } from "@/app/api/forgot-password/route";
import { POST as resetRoute } from "@/app/api/reset-password/route";

const NEW_PASSWORD = "new-password-1";
const { authorize } = (
  authOptions.providers[0] as unknown as { options: CredentialsConfig }
).options;

/** Sends a request and waits for the work done after the response. */
async function send(
  route: (request: Request) => Promise<Response>,
  body: unknown,
  ip?: string,
) {
  const res = await route(jsonRequest(body, { ip }));
  await Promise.all(pending.splice(0));
  return { status: res.status, body: await res.json() };
}
const forgot = (email: unknown, ip?: string) => send(forgotRoute, { email }, ip);
const reset = (token: unknown, password: unknown = NEW_PASSWORD, ip?: string) =>
  send(resetRoute, { token, password }, ip);

const lastEmail = async () => {
  const { to, subject, react } = sendEmail.mock.lastCall![0];
  return { to, subject, html: await render(react) };
};
async function requestToken(email = "alice@example.com") {
  await forgot(email);
  const { html } = await lastEmail();
  return html.match(
    /https:\/\/app\.example\.com\/reset-password\?token=([\w-]+)"/,
  )![1];
}
const login = (password: string) =>
  authorize({ identifier: "alice", password }, {
    headers: {},
  } as Parameters<typeof authorize>[1]);
const hasPassword = async (password: string) =>
  bcrypt.compare(
    password,
    (await UserModel.findOne({ username: "alice" }))!.password,
  );

beforeEach(() => {
  sendEmail.mockReset();
  sendEmail.mockResolvedValue({ data: { id: "1" }, error: null });
});

describe("POST /api/forgot-password", () => {
  it("emails a link and stores only its hash", async () => {
    await createUser();
    const token = await requestToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect((await lastEmail()).to).toBe("alice@example.com");
    const stored = await UserModel.findOne({ username: "alice" }).lean();
    expect(stored!.resetTokenHash).toBeTruthy();
    expect(JSON.stringify(stored)).not.toContain(token);
    expect(await hasPassword(PASSWORD)).toBe(true);
  });

  it("answers the same for unknown and unverified addresses, without an email", async () => {
    await createUser();
    await createUser({
      username: "carol",
      email: "carol@example.com",
      isVerified: false,
    });
    const known = await forgot("alice@example.com");
    expect(known.status).toBe(200);
    expect(await forgot("ghost@example.com")).toEqual(known);
    expect(await forgot("carol@example.com")).toEqual(known);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("answers the same when the email or the account lookup fails", async () => {
    await createUser();
    const expected = await forgot("ghost@example.com");
    sendEmail.mockResolvedValue({ data: null, error: { message: "down" } });
    expect(await forgot("alice@example.com")).toEqual(expected);
    const query = vi
      .spyOn(UserModel, "findOneAndUpdate")
      .mockRejectedValue(new Error("db down"));
    try {
      expect(await forgot("alice@example.com")).toEqual(expected);
    } finally {
      query.mockRestore();
    }
  });

  it("limits requests per address and per sender", async () => {
    await createUser();
    for (const email of ["alice@example.com", "ghost@example.com"]) {
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        statuses.push((await forgot(email, `198.51.100.${i}`)).status);
      }
      expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
    }
    expect(sendEmail).toHaveBeenCalledTimes(5);

    for (let i = 0; i < 20; i++) await forgot(`u${i}@example.com`, "192.0.2.1");
    expect((await forgot("u20@example.com", "192.0.2.1")).status).toBe(429);
  });

  it.each([{ $ne: null }, "nope", "", null, 5])(
    "refuses an invalid address: %j",
    async (email) => {
      await createUser();
      expect((await forgot(email)).status).toBe(400);
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );
});

describe("POST /api/reset-password", () => {
  it("changes the password once and tells the owner", async () => {
    await createUser();
    const token = await requestToken();
    expect((await reset(token)).status).toBe(200);
    expect(await login(PASSWORD)).toBeNull();
    expect(await login(NEW_PASSWORD)).toMatchObject({ username: "alice" });
    expect(await lastEmail()).toMatchObject({
      to: "alice@example.com",
      subject: "Your ANONIVA password was changed",
    });

    expect((await reset(token, "another-one-2")).status).toBe(400);
    expect(await hasPassword(NEW_PASSWORD)).toBe(true);
    const stored = await UserModel.findOne({ username: "alice" }).lean();
    expect(stored).not.toHaveProperty("resetTokenHash");
    expect(stored).not.toHaveProperty("resetTokenExpiry");
  });

  it("refuses expired, replaced and made-up links", async () => {
    await createUser();
    const first = await requestToken();
    const second = await requestToken();
    expect((await reset(first)).status).toBe(400);
    expect((await reset("made-up")).status).toBe(400);

    const at = (minutes: number) =>
      UserModel.findOne({
        resetTokenExpiry: {
          $gt: new Date(Date.now() + (minutes - 1) * 60_000),
          $lte: new Date(Date.now() + minutes * 60_000),
        },
      });
    expect(await at(30)).not.toBeNull();
    await UserModel.updateOne({}, { resetTokenExpiry: new Date(Date.now() - 1) });
    expect((await reset(second)).status).toBe(400);
    expect(await hasPassword(PASSWORD)).toBe(true);
  });

  it("lets a link used twice at the same time work only once", async () => {
    await createUser();
    const token = await requestToken();
    const results = await Promise.all([
      reset(token, "password-one"),
      reset(token, "password-two"),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it("keeps the link after a refused password", async () => {
    await createUser();
    const token = await requestToken();
    expect((await reset(token, "short")).status).toBe(400);
    expect((await reset(token)).status).toBe(200);
  });

  it.each([{ $ne: null }, null, "", "x".repeat(101)])(
    "refuses a crafted token: %j",
    async (token) => {
      await createUser();
      await requestToken();
      expect((await reset(token)).status).toBe(400);
      expect(await hasPassword(PASSWORD)).toBe(true);
    },
  );

  it("limits attempts from one sender", async () => {
    for (let i = 0; i < 20; i++) await reset("x", NEW_PASSWORD, "192.0.2.1");
    expect((await reset("x", NEW_PASSWORD, "192.0.2.1")).status).toBe(429);
  });
});

describe("logins after a reset", () => {
  type JwtParams = Parameters<
    NonNullable<NonNullable<typeof authOptions.callbacks>["jwt"]>
  >[0];
  const jwt = (params: Partial<JwtParams>) =>
    authOptions.callbacks!.jwt!(params as JwtParams);
  /** The login token NextAuth would make for this user. */
  const tokenFor = async (password: string) => {
    const user = (await login(password))!;
    return jwt({ token: { sub: user.id }, user });
  };

  it("ends every earlier login of that account only", async () => {
    await createUser();
    const bob = await createUser({ username: "bob", email: "bob@example.com" });
    const before = await tokenFor(PASSWORD);
    const bobs: JWT = { sub: String(bob._id) };
    await expect(jwt({ token: before })).resolves.toEqual(before);

    await reset(await requestToken());
    await expect(jwt({ token: before })).rejects.toThrow("no longer valid");
    await expect(jwt({ token: bobs })).resolves.toEqual(bobs);
    const after = await tokenFor(NEW_PASSWORD);
    await expect(jwt({ token: after })).resolves.toEqual(after);

    await reset(await requestToken(), PASSWORD);
    await expect(jwt({ token: after })).rejects.toThrow("no longer valid");
  });

  it("keeps logins made before this feature, until a reset", async () => {
    const user = await createUser();
    const old: JWT = { sub: String(user._id), username: "alice" };
    await expect(jwt({ token: old })).resolves.toEqual(old);
    await reset(await requestToken());
    await expect(jwt({ token: old })).rejects.toThrow("no longer valid");
  });

  it("keeps logins during a database outage", async () => {
    const user = await createUser();
    const token: JWT = { sub: String(user._id) };
    const query = vi.spyOn(UserModel, "findById").mockImplementation(() => {
      throw new Error("db down");
    });
    try {
      await expect(jwt({ token })).resolves.toEqual(token);
    } finally {
      query.mockRestore();
    }
  });
});
