import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "react-email";
import UserModel from "@/model/User";
import { afterResponse } from "../setup/after";
import { createUser, getInbox, jsonRequest, listRequest } from "../setup/helpers";

const { getServerSession, sendEmail } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  sendEmail: vi.fn(),
}));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/resend", () => ({ resend: { emails: { send: sendEmail } } }));

import { GET as getSetting, POST as saveSetting } from "@/app/api/email-alerts/route";
import { GET as openInbox } from "@/app/api/get-messages/route";
import { POST as sendRoute } from "@/app/api/send-message/route";
import { POST as signup } from "@/app/api/signup/route";

const send = async (content = "hello there") => {
  const res = await sendRoute(jsonRequest({ username: "alice", content }));
  await afterResponse();
  return res.status;
};

beforeEach(() => {
  getServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });
  sendEmail.mockReset();
  sendEmail.mockResolvedValue({ data: { id: "1" }, error: null });
});

describe("new message emails", () => {
  it("tells the owner without showing the message", async () => {
    await createUser({ emailAlerts: true });
    expect(await send("a secret text")).toBe(200);
    const { to, react } = sendEmail.mock.calls[0][0];
    const html = await render(react);
    expect(to).toBe("alice@example.com");
    expect(html).toContain("https://app.example.com/dashboard");
    expect(html).not.toContain("a secret text");
  });

  it("sends one email until the inbox is opened", async () => {
    await createUser({ emailAlerts: true });
    await Promise.all([send(), send(), send()]);
    await send();
    expect(sendEmail).toHaveBeenCalledTimes(1);

    expect((await openInbox(listRequest())).status).toBe(200);
    await send();
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["alerts are off", { emailAlerts: false }, "hello"],
    ["the account is older than alerts", {}, "hello"],
    ["the email isn't verified", { emailAlerts: true, isVerified: false }, "hello"],
    ["the message is filtered", { emailAlerts: true }, "you fucking idiot"],
    ["the page is paused", { emailAlerts: true, isAcceptingMessages: false }, "hello"],
  ])("sends nothing when %s", async (_, user, content) => {
    await createUser(user);
    await send(content);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("delivers the message when the email fails, and tries again next time", async () => {
    await createUser({ emailAlerts: true });
    sendEmail.mockResolvedValueOnce({ data: null, error: { message: "down" } });
    expect(await send()).toBe(200);
    expect(await getInbox()).toHaveLength(1);
    await send();
    expect(sendEmail).toHaveBeenCalledTimes(2);
  });

  it("is on for new accounts", async () => {
    await signup(
      jsonRequest({ username: "bob", email: "bob@example.com", password: "password123" }),
    );
    expect((await UserModel.findOne({ username: "bob" }))!.emailAlerts).toBe(true);
  });
});

describe("/api/email-alerts", () => {
  const read = async () => (await (await getSetting()).json()).emailAlerts;
  const save = async (emailAlerts: unknown) =>
    (await saveSetting(jsonRequest({ emailAlerts }))).status;

  it("reads and saves the setting", async () => {
    await createUser();
    expect(await read()).toBe(false);
    expect(await save(true)).toBe(200);
    expect(await read()).toBe(true);
    expect(await save("yes")).toBe(400);
    expect(await read()).toBe(true);
  });

  it("requires a login", async () => {
    await createUser();
    getServerSession.mockResolvedValue(null);
    expect((await getSetting()).status).toBe(401);
    expect(await save(true)).toBe(401);
  });
});
