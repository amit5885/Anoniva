import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "react-email";
import { addMessages, createUser, jsonRequest } from "../setup/helpers";
import MessageModel from "@/model/Message";
import UserModel from "@/model/User";
import { checkRateLimit } from "@/lib/rateLimit";

const { sendEmail } = vi.hoisted(() => ({ sendEmail: vi.fn() }));
vi.mock("@/lib/resend", () => ({ resend: { emails: { send: sendEmail } } }));

import { POST as signup } from "@/app/api/signup/route";
import { POST as resend } from "@/app/api/resend-code/route";
import { POST as verify } from "@/app/api/verify-code/route";
import { GET as checkUsername } from "@/app/api/check-unique-user/route";

const newUser = {
  username: "bob",
  email: "bob@example.com",
  password: "password123",
};

beforeEach(() => {
  sendEmail.mockReset();
  sendEmail.mockResolvedValue({ data: { id: "1" }, error: null });
});

describe("POST /api/signup", () => {
  it("creates an unverified user and emails the code", async () => {
    const res = await signup(jsonRequest(newUser));
    expect(res.status).toBe(201);

    const user = (await UserModel.findOne({ username: "bob" }))!;
    expect(user.isVerified).toBe(false);
    expect(user.password).not.toBe(newUser.password);

    const html = await render(sendEmail.mock.calls[0][0].react);
    expect(html).toContain(user.verifyCode);
    expect(html).toContain("https://app.example.com/verify/bob");
    expect(html).not.toContain("localhost");
  });

  it("reports failure when Resend returns an error", async () => {
    sendEmail.mockResolvedValue({
      data: null,
      error: { name: "validation_error", message: "Domain not verified" },
    });
    const res = await signup(jsonRequest(newUser));
    expect(res.status).toBe(500);
    expect((await res.json()).success).toBe(false);
  });

  it("rejects a taken username and a taken email", async () => {
    await createUser();
    const sameName = await signup(jsonRequest({ ...newUser, username: "alice" }));
    const sameEmail = await signup(
      jsonRequest({ ...newUser, email: "alice@example.com" }),
    );
    expect(sameName.status).toBe(400);
    expect(sameEmail.status).toBe(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("moves a pending signup to a new username", async () => {
    await signup(jsonRequest(newUser));
    const res = await signup(jsonRequest({ ...newUser, username: "robert" }));
    expect(res.status).toBe(201);
    expect(await UserModel.countDocuments()).toBe(1);

    const { verifyCode } = (await UserModel.findOne({ username: "robert" }))!;
    const verified = await verify(
      jsonRequest({ username: "robert", code: verifyCode }),
    );
    expect(verified.status).toBe(200);
  });

  it("reserves a username only until the pending code expires", async () => {
    const pending = await createUser({ isVerified: false });
    await addMessages("alice", [{ content: "for the first alice" }]);
    const claim = () => signup(jsonRequest({ ...newUser, username: "alice" }));

    expect((await claim()).status).toBe(400);
    expect(await UserModel.exists({ _id: pending._id })).not.toBeNull();

    await UserModel.updateOne(
      { _id: pending._id },
      { verifyCodeExpiry: new Date(Date.now() - 1000) },
    );
    expect((await claim()).status).toBe(201);
    const users = await UserModel.find({ username: "alice" });
    expect(users.map((u) => u.email)).toEqual(["bob@example.com"]);
    expect(await MessageModel.countDocuments()).toBe(0);
  });

  it("never releases a verified username, even with an old code", async () => {
    await createUser({ verifyCodeExpiry: new Date(0) });
    const res = await signup(jsonRequest({ ...newUser, username: "alice" }));
    expect(res.status).toBe(400);
    expect((await UserModel.findOne({ username: "alice" }))!.email).toBe(
      "alice@example.com",
    );
  });

  it("gives a username to only one of two simultaneous signups", async () => {
    await UserModel.init();
    const responses = await Promise.all(
      ["a@example.com", "b@example.com"].map((email) =>
        signup(jsonRequest({ ...newUser, email })),
      ),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([201, 400]);
  });

  it("limits emails to one address and signups from one sender", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await signup(jsonRequest(newUser, { ip: `198.51.100.${i}` }));
      statuses.push(res.status);
    }
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
    expect(sendEmail).toHaveBeenCalledTimes(5);

    // Use up all but one directly: real signups hash a password, which is slow.
    for (let i = 0; i < 19; i++) {
      await checkRateLimit("signupPerIp", "192.0.2.1");
    }
    const signupAs = (name: string) =>
      signup(
        jsonRequest(
          { ...newUser, username: name, email: `${name}@example.com` },
          { ip: "192.0.2.1" },
        ),
      );
    expect((await signupAs("user20")).status).toBe(201);
    expect((await signupAs("user21")).status).toBe(429);
  });

  it.each([
    { ...newUser, username: { $ne: null } },
    { ...newUser, username: "a" },
    { ...newUser, email: { $ne: null } },
    { ...newUser, email: "nope" },
    { ...newUser, password: "short" },
    {},
  ])("rejects invalid input: %j", async (body) => {
    const res = await signup(jsonRequest(body));
    expect(res.status).toBe(400);
    expect(await UserModel.countDocuments()).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });
});

describe("POST /api/verify-code", () => {
  it("verifies with the right code and never logs it", async () => {
    await createUser({ isVerified: false });
    vi.mocked(console.log).mockClear();
    const res = await verify(jsonRequest({ username: "alice", code: "123456" }));
    expect(res.status).toBe(200);
    expect((await UserModel.findOne({ username: "alice" }))!.isVerified).toBe(true);
    expect(JSON.stringify(vi.mocked(console.log).mock.calls)).not.toContain("123456");
  });

  it("rejects wrong, expired and malformed codes", async () => {
    await createUser({ isVerified: false });
    await createUser({
      username: "carol",
      email: "carol@example.com",
      isVerified: false,
      verifyCodeExpiry: new Date(Date.now() - 1000),
    });
    const attempt = async (username: unknown, code: unknown) =>
      (await verify(jsonRequest({ username, code }))).status;

    expect(await attempt("alice", "000000")).toBe(400);
    expect(await attempt("carol", "123456")).toBe(400);
    expect(await attempt("alice", { $ne: null })).toBe(400);
    expect(await attempt({ $ne: null }, "123456")).toBe(400);
    expect(await attempt("ghost", "123456")).toBe(404);
    expect(await UserModel.countDocuments({ isVerified: true })).toBe(0);
  });

  it("stops code guessing even when the attacker changes IP", async () => {
    await createUser({ isVerified: false });
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await verify(
        jsonRequest({ username: "alice", code: "000000" }, { ip: `198.51.100.${i}` }),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10)).toEqual(Array(10).fill(400));
    expect(statuses[10]).toBe(429);

    const rightCode = await verify(
      jsonRequest({ username: "alice", code: "123456" }),
    );
    expect(rightCode.status).toBe(429);
  });
});

describe("POST /api/resend-code", () => {
  const MINUTE = 60_000;
  const request = async (username: unknown = "alice", ip?: string) => {
    const res = await resend(jsonRequest({ username }, { ip }));
    return {
      status: res.status,
      retryAfter: Number(res.headers.get("retry-after")),
      message: (await res.json()).message as string,
    };
  };
  /** An unverified account whose code was sent this long ago. */
  const pendingUser = (sentMsAgo: number) =>
    createUser({
      isVerified: false,
      verifyCodeExpiry: new Date(Date.now() + 15 * MINUTE - sentMsAgo),
    });
  const skipWait = () =>
    UserModel.updateOne({}, { verifyCodeExpiry: new Date() });

  it.each([MINUTE, 60 * MINUTE])(
    "replaces a code sent %d ms ago",
    async (sentMsAgo) => {
      await pendingUser(sentMsAgo);
      expect((await request()).status).toBe(200);

      const user = (await UserModel.findOne({ username: "alice" }))!;
      const { to, react } = sendEmail.mock.calls[0][0];
      expect(to).toBe("alice@example.com");
      expect(await render(react)).toContain(user.verifyCode);
      const minutesLeft = (+user.verifyCodeExpiry - Date.now()) / MINUTE;
      expect(minutesLeft).toBeGreaterThan(14.9);
      expect(minutesLeft).toBeLessThanOrEqual(15);

      const verifyWith = async (code: string) =>
        (await verify(jsonRequest({ username: "alice", code }))).status;
      expect(await verifyWith("123456")).toBe(400);
      expect(await verifyWith(user.verifyCode)).toBe(200);
    },
  );

  it("makes people wait 60 seconds, also right after signing up", async () => {
    await signup(jsonRequest(newUser));
    const res = await request("bob");
    expect(res.status).toBe(429);
    expect(res.retryAfter).toBeGreaterThan(55);
    expect(res.retryAfter).toBeLessThanOrEqual(60);
    expect(res.message).toContain(`${res.retryAfter} seconds`);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("sends one email for two requests at the same time", async () => {
    await pendingUser(2 * MINUTE);
    const results = await Promise.all([request(), request()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 429]);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("limits emails to one address together with signup", async () => {
    await signup(jsonRequest(newUser));
    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) {
      await skipWait();
      statuses.push((await request("bob", `198.51.100.${i}`)).status);
    }
    expect(statuses).toEqual([200, 200, 200, 200, 429]);
    expect(sendEmail).toHaveBeenCalledTimes(5);
  });

  it("limits requests from one sender", async () => {
    for (let i = 0; i < 20; i++) await request(`ghost${i}`, "192.0.2.1");
    expect((await request("ghost", "192.0.2.1")).status).toBe(429);
  });

  it("refuses verified, unknown and crafted usernames", async () => {
    await createUser({ verifyCodeExpiry: new Date(0) });
    expect((await request("alice")).status).toBe(400);
    expect((await request("ghost")).status).toBe(404);
    for (const username of [{ $ne: null }, "", null, 5]) {
      expect((await request(username)).status).toBe(400);
    }
    expect(sendEmail).not.toHaveBeenCalled();
    expect((await UserModel.findOne())!.verifyCode).toBe("123456");
  });

  it("reports failure when the email can't be sent", async () => {
    await pendingUser(2 * MINUTE);
    sendEmail.mockResolvedValue({ data: null, error: { message: "down" } });
    expect((await request()).status).toBe(500);
  });
});

describe("GET /api/check-unique-user", () => {
  const check = (username: string) =>
    checkUsername(
      new Request(`http://localhost/api/check-unique-user?username=${username}`),
    );

  it("reports a taken username as taken", async () => {
    await createUser();
    expect((await check("alice"))!.status).toBe(400);
  });

  it("reports a free username as available and rejects invalid ones", async () => {
    expect((await check("free_name"))!.status).toBe(200);
    expect((await check("a"))!.status).toBe(400);
  });
});
