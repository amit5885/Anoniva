import { beforeEach, describe, expect, it, vi } from "vitest";
import { createUser, jsonRequest } from "../setup/helpers";
import UserModel from "@/model/User";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));

import { POST as sendMessage } from "@/app/api/send-message/route";
import {
  DELETE as removeReply,
  PUT as saveReply,
} from "@/app/api/public-reply/[messageid]/route";

const params = (id: unknown) => ({
  params: Promise.resolve({ messageid: String(id) }),
});
const save = (id: unknown, body: unknown = { reply: "thanks" }) =>
  saveReply(jsonRequest(body, { method: "PUT" }), params(id));
const remove = (id: unknown) =>
  removeReply(new Request("http://localhost", { method: "DELETE" }), params(id));
const inbox = async () =>
  (await UserModel.findOne({ username: "alice" }).lean())!.messages;
const send = (content: string) =>
  sendMessage(jsonRequest({ username: "alice", content }));

beforeEach(async () => {
  getServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });
  await createUser();
  await send("first");
  await send("second");
});

describe("public replies", () => {
  it("publishes a reply to one message only", async () => {
    const [first] = await inbox();
    expect((await save(first._id, { reply: "  thanks \n" })).status).toBe(200);

    const [answered, other] = await inbox();
    expect(answered.reply).toBe("thanks");
    expect(answered.repliedAt).toBeInstanceOf(Date);
    expect(other).not.toHaveProperty("reply");
  });

  it("keeps the first reply date when edited", async () => {
    const [{ _id }] = await inbox();
    await save(_id);
    const [{ repliedAt }] = await inbox();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await save(_id, { reply: "edited" });
    expect((await inbox())[0]).toMatchObject({ reply: "edited", repliedAt });
  });

  it("removes a reply but keeps the message", async () => {
    const [{ _id }] = await inbox();
    await save(_id);
    expect((await remove(_id)).status).toBe(200);
    const [message] = await inbox();
    expect(message.content).toBe("first");
    expect(message).not.toHaveProperty("reply");
    expect(message).not.toHaveProperty("repliedAt");
  });

  it("refuses filtered messages", async () => {
    await send("fuck you");
    const message = (await inbox())[2];
    expect((await save(message._id)).status).toBe(409);
    expect((await inbox())[2]).not.toHaveProperty("reply");
  });

  it("refuses messages whose sender was never told", async () => {
    await UserModel.updateOne(
      { username: "alice" },
      { $push: { messages: { content: "from last year" } } },
    );
    const message = (await inbox())[2];
    expect((await save(message._id)).status).toBe(409);
    expect((await inbox())[2]).not.toHaveProperty("reply");
  });

  it.each([{}, null, { reply: "" }, { reply: "  \n " }, { reply: { $ne: 1 } }, { reply: "x".repeat(501) }])(
    "refuses an invalid reply: %j",
    async (body) => {
      const [{ _id }] = await inbox();
      expect((await save(_id, body)).status).toBe(400);
      expect((await inbox())[0]).not.toHaveProperty("reply");
    },
  );

  it("accepts exactly 500 characters", async () => {
    const [{ _id }] = await inbox();
    expect((await save(_id, { reply: "x".repeat(500) })).status).toBe(200);
  });

  it("lets only the owner publish or remove", async () => {
    const [{ _id }] = await inbox();
    await save(_id);

    await createUser({ username: "bob", email: "bob@example.com" });
    getServerSession.mockResolvedValue({ user: { email: "bob@example.com" } });
    expect((await save(_id, { reply: "hacked" })).status).toBe(404);
    expect((await remove(_id)).status).toBe(404);
    expect((await save("not-an-id")).status).toBe(404);

    getServerSession.mockResolvedValue(null);
    expect((await save(_id, { reply: "hacked" })).status).toBe(401);
    expect((await remove(_id)).status).toBe(401);
    expect((await inbox())[0].reply).toBe("thanks");
  });
});
