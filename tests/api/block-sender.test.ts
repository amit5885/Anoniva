import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createUser, jsonRequest } from "../setup/helpers";
import BlockModel from "@/model/Block";
import MessageSenderModel from "@/model/MessageSender";
import UserModel from "@/model/User";
import { getSenderHash } from "@/lib/sender";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));

import { POST as sendMessage } from "@/app/api/send-message/route";
import { POST as blockSender } from "@/app/api/block-sender/[messageid]/route";
import { DELETE as deleteMessage } from "@/app/api/delete-message/[messageid]/route";
import { GET as getMessages } from "@/app/api/get-messages/route";

const BAD_IP = "198.51.100.1";
const params = (messageid: string) => ({ params: Promise.resolve({ messageid }) });
const request = new Request("http://localhost", { method: "POST" });

const signInAs = (username: string) =>
  getServerSession.mockResolvedValue({ user: { email: `${username}@example.com` } });
const send = (content: string, ip = BAD_IP, username = "alice") =>
  sendMessage(jsonRequest({ username, content }, { ip }));
const inbox = async (username = "alice") =>
  (await UserModel.findOne({ username }))!.messages;
const contents = async (username = "alice") =>
  (await inbox(username)).map((m) => m.content);
const block = async (id: unknown) => blockSender(request, params(String(id)));

beforeEach(async () => {
  await createUser();
  await createUser({ username: "bob", email: "bob@example.com" });
  signInAs("alice");
});

describe("blocking a sender", () => {
  it("silently drops their messages but delivers everyone else's", async () => {
    const before = await (await send("first")).json();
    expect((await block((await inbox())[0]._id)).status).toBe(200);

    const res = await send("second");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(before);
    await send("friendly", "198.51.100.2");
    expect(await contents()).toEqual(["first", "friendly"]);
  });

  it("applies only to the inbox that blocked them", async () => {
    await send("first");
    await block((await inbox())[0]._id);
    await send("hello bob", BAD_IP, "bob");
    expect(await contents("bob")).toEqual(["hello bob"]);
  });

  it("ends after 30 days", async () => {
    await send("first");
    await block((await inbox())[0]._id);
    const { expiresAt } = (await BlockModel.findOne())!;
    const days = (expiresAt.getTime() - Date.now()) / 86_400_000;
    expect(days).toBeCloseTo(30, 1);

    await BlockModel.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    await send("second");
    expect(await contents()).toEqual(["first", "second"]);
  });

  it("can be repeated without creating duplicates", async () => {
    await BlockModel.init();
    await send("first");
    const id = (await inbox())[0]._id;
    const results = await Promise.all([block(id), block(id), block(id)]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(await BlockModel.countDocuments()).toBe(1);
  });

  it("is refused without a session, and for other people's messages", async () => {
    await send("hello bob", BAD_IP, "bob");
    const id = (await inbox("bob"))[0]._id;
    expect((await block(id)).status).toBe(404);
    expect((await block("not-an-id")).status).toBe(404);
    expect((await block(new Types.ObjectId())).status).toBe(404);

    getServerSession.mockResolvedValue(null);
    expect((await block(id)).status).toBe(401);
    expect(await BlockModel.countDocuments()).toBe(0);
  });

  it("explains when a message is too old", async () => {
    await UserModel.updateOne(
      { username: "alice" },
      { $push: { messages: { content: "from last year" } } },
    );
    expect((await block((await inbox())[0]._id)).status).toBe(409);

    await send("expired");
    await MessageSenderModel.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
    expect((await block((await inbox())[1]._id)).status).toBe(409);
  });

  it("never blocks everyone when the IP is unknown", async () => {
    await send("first", "");
    expect(await contents()).toEqual(["first"]);
    expect(await MessageSenderModel.countDocuments()).toBe(0);
    expect((await block((await inbox())[0]._id)).status).toBe(409);
  });
});

describe("sender privacy", () => {
  it("stores no raw IP and shows the recipient nothing", async () => {
    await send("first");
    const stored = JSON.stringify(await MessageSenderModel.find().lean());
    expect(stored).not.toContain(BAD_IP);

    const { messages } = await (await getMessages())!.json();
    expect(Object.keys(messages[0]).sort()).toEqual([
      "_id",
      "canPublish",
      "content",
      "createdAt",
    ]);
  });

  it("deletes the sender code with the message", async () => {
    await send("first");
    await deleteMessage(request, params(String((await inbox())[0]._id)));
    expect(await MessageSenderModel.countDocuments()).toBe(0);
  });

  it("expires codes and blocks in the database", async () => {
    for (const model of [MessageSenderModel, BlockModel]) {
      await model.init();
      expect(await model.collection.indexes()).toContainEqual(
        expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
      );
    }
  });
});

describe("getSenderHash", () => {
  it("differs per recipient, so senders can't be linked", () => {
    expect(getSenderHash(BAD_IP, "a")).not.toBe(getSenderHash(BAD_IP, "b"));
  });

  it("treats addresses in one IPv6 network as one sender", () => {
    const hash = getSenderHash("2001:db8:1:2::1", "a");
    expect(getSenderHash("2001:0DB8:1:2:aaaa:bbbb:cccc:dddd", "a")).toBe(hash);
    expect(getSenderHash("2001:db8:1:3::1", "a")).not.toBe(hash);
    expect(getSenderHash("::1", "a")).not.toBeNull();
  });

  it("treats IPv4 written as IPv6 as the same sender", () => {
    expect(getSenderHash(`::ffff:${BAD_IP}`, "a")).toBe(getSenderHash(BAD_IP, "a"));
  });

  it.each(["unknown", "", "nonsense"])("returns null for %j", (ip) => {
    expect(getSenderHash(ip, "a")).toBeNull();
  });
});
