import { render } from "react-email";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createUser, jsonRequest } from "../setup/helpers";
import MessageSenderModel from "@/model/MessageSender";
import ReportModel from "@/model/Report";
import UserModel from "@/model/User";

const { getServerSession, sendEmail } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  sendEmail: vi.fn(),
}));
vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/lib/resend", () => ({ resend: { emails: { send: sendEmail } } }));

import { POST as sendMessage } from "@/app/api/send-message/route";
import { POST as reportMessage } from "@/app/api/report-message/[messageid]/route";

const report = (id: unknown, body: unknown = { reason: "threat" }) =>
  reportMessage(jsonRequest(body), {
    params: Promise.resolve({ messageid: String(id) }),
  });
const inbox = async (username = "alice") =>
  (await UserModel.findOne({ username }))!.messages;

beforeEach(async () => {
  vi.stubEnv("REPORT_EMAIL", "mod@example.com");
  sendEmail.mockReset();
  sendEmail.mockResolvedValue({ data: { id: "1" }, error: null });
  getServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });
  await createUser();
  for (const content of ["keep me", "<b>nasty</b>"]) {
    await sendMessage(jsonRequest({ username: "alice", content }));
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("reporting a message", () => {
  it("saves a copy, removes the message and emails the operator", async () => {
    const id = (await inbox())[1]._id;
    expect((await report(id)).status).toBe(200);

    expect((await inbox()).map((m) => m.content)).toEqual(["keep me"]);
    expect(await ReportModel.findById(id).lean()).toMatchObject({
      recipientUsername: "alice",
      reason: "threat",
      content: "<b>nasty</b>",
    });

    const email = sendEmail.mock.calls[0][0];
    expect(email.to).toBe("mod@example.com");
    const html = await render(email.react);
    expect(html).toContain("Threat of harm");
    expect(html).toContain("&lt;b&gt;nasty&lt;/b&gt;");
  });

  it("keeps nothing that identifies the sender", async () => {
    const id = (await inbox())[1]._id;
    const { senderHash } = (await MessageSenderModel.findById(id))!;
    await report(id);
    expect(await MessageSenderModel.findById(id)).toBeNull();
    expect(JSON.stringify(await ReportModel.findById(id).lean())).not.toContain(
      senderHash,
    );
  });

  it.each([
    ["returns an error", () => sendEmail.mockResolvedValue({ data: null, error: { message: "no" } })],
    ["throws", () => sendEmail.mockRejectedValue(new Error("down"))],
  ])("still saves the report when the email %s", async (_name, breakEmail) => {
    breakEmail();
    expect((await report((await inbox())[1]._id)).status).toBe(200);
    expect(await ReportModel.countDocuments()).toBe(1);
    expect(await inbox()).toHaveLength(1);
  });

  it("works without REPORT_EMAIL", async () => {
    vi.stubEnv("REPORT_EMAIL", "");
    expect((await report((await inbox())[1]._id)).status).toBe(200);
    expect(await ReportModel.countDocuments()).toBe(1);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("creates one report and one email for repeated clicks", async () => {
    const id = (await inbox())[1]._id;
    const statuses = (await Promise.all([report(id), report(id)])).map((r) => r.status);
    expect(statuses).toContain(200);
    expect((await report(id)).status).toBe(404);
    expect(await ReportModel.countDocuments()).toBe(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("refuses bad reasons, other people's messages and signed-out users", async () => {
    const id = (await inbox())[1]._id;
    for (const body of [{}, { reason: "nope" }, { reason: { $ne: null } }, null]) {
      expect((await report(id, body)).status).toBe(400);
    }
    expect((await report("not-an-id")).status).toBe(404);

    await createUser({ username: "bob", email: "bob@example.com" });
    getServerSession.mockResolvedValue({ user: { email: "bob@example.com" } });
    expect((await report(id)).status).toBe(404);
    getServerSession.mockResolvedValue(null);
    expect((await report(id)).status).toBe(401);

    expect(await inbox()).toHaveLength(2);
    expect(await ReportModel.countDocuments()).toBe(0);
  });

  it("limits reports per user", async () => {
    await UserModel.updateOne(
      { username: "alice" },
      { messages: Array.from({ length: 21 }, (_, i) => ({ content: `m${i}` })) },
    );
    const statuses: number[] = [];
    for (const message of await inbox()) {
      statuses.push((await report(message._id)).status);
    }
    expect(statuses).toEqual([...Array(20).fill(200), 429]);
    expect(await inbox()).toHaveLength(1);
  });
});
