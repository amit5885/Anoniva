import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  addMessages,
  createUser,
  getInbox,
  jsonRequest,
  listRequest,
} from "../setup/helpers";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));

import { GET as listMessages } from "@/app/api/get-messages/route";
import { PUT as saveReply } from "@/app/api/public-reply/[messageid]/route";
import { POST as readMessages } from "@/app/api/read-messages/route";
import { POST as sendMessage } from "@/app/api/send-message/route";
import { PATCH as updateMessage } from "@/app/api/update-message/[messageid]/route";

const list = async (query = "") => (await listMessages(listRequest(query))).json();
const read = (ids: unknown) => readMessages(jsonRequest({ ids }));
const update = (id: unknown, body: unknown) =>
  updateMessage(jsonRequest(body, { method: "PATCH" }), {
    params: Promise.resolve({ messageid: String(id) }),
  });
const send = (content: string) =>
  sendMessage(jsonRequest({ username: "alice", content }));

beforeEach(async () => {
  getServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });
  await createUser();
  await createUser({ username: "bob", email: "bob@example.com" });
});

describe("unread messages", () => {
  it("stay unread until marked, and older messages count as read", async () => {
    await addMessages("alice", [{ content: "from last year" }]);
    await send("one");
    await send("two");
    await list();
    expect((await list()).counts.unread).toBe(2);

    const [, one] = await getInbox();
    expect((await read([String(one._id)])).status).toBe(200);
    const page = await list();
    expect(page.counts.unread).toBe(1);
    expect(
      page.messages.map((m: { isUnread?: boolean }) => m.isUnread ?? false),
    ).toEqual([true, false, false]);
  });

  it("count only the inbox, whatever the search", async () => {
    await send("hello");
    await send("fuck you");
    expect((await list("q=nothing")).counts).toEqual({
      inbox: 0,
      favourites: 0,
      filtered: 0,
      unread: 1,
    });
  });

  it("can't be marked by someone else", async () => {
    const [bobs] = await addMessages("bob", [{ content: "hi", isUnread: true }]);
    expect((await read([String(bobs._id)])).status).toBe(200);
    expect((await getInbox("bob"))[0].isUnread).toBe(true);
  });

  it("refuses invalid ids and signed-out users", async () => {
    const id = String(new Types.ObjectId());
    for (const ids of [[], ["x"], [{ $ne: null }], "x", Array(101).fill(id)]) {
      expect((await read(ids)).status).toBe(400);
    }
    getServerSession.mockResolvedValue(null);
    expect((await read([id])).status).toBe(401);
  });
});

describe("favourites", () => {
  it("can be added, listed, searched and removed", async () => {
    const [cat, dog] = await addMessages("alice", [
      { content: "cat" },
      { content: "dog" },
    ]);
    await update(cat._id, { isFavourite: true });
    await update(dog._id, { isFavourite: true });
    const found = await list("view=favourites&q=cat");
    expect(found.messages.map((m: { content: string }) => m.content)).toEqual(["cat"]);

    await update(cat._id, { isFavourite: false });
    const page = await list("view=favourites");
    expect(page.messages.map((m: { content: string }) => m.content)).toEqual(["dog"]);
    expect(page.counts).toMatchObject({ inbox: 2, favourites: 1 });
  });
});

describe("moving to the inbox", () => {
  it("moves a filtered message and allows a public reply", async () => {
    await send("my friend Dick says hi");
    const [{ _id }] = await getInbox();
    const reply = () =>
      saveReply(jsonRequest({ reply: "hi" }, { method: "PUT" }), {
        params: Promise.resolve({ messageid: String(_id) }),
      });
    expect((await list()).counts).toMatchObject({ inbox: 0, filtered: 1 });
    expect((await reply()).status).toBe(409);

    expect((await update(_id, { moveToInbox: true })).status).toBe(200);
    expect((await list()).counts).toMatchObject({ inbox: 1, filtered: 0 });
    expect((await reply()).status).toBe(200);
  });
});

it("changes only the owner's messages, and only allowed fields", async () => {
  const [bobs] = await addMessages("bob", [{ content: "hi", isFiltered: true }]);
  const [mine] = await addMessages("alice", [{ content: "old" }]);
  expect((await update(bobs._id, { isFavourite: true })).status).toBe(404);
  expect((await update(bobs._id, { moveToInbox: true })).status).toBe(404);
  expect((await update("not-an-id", { isFavourite: true })).status).toBe(404);

  for (const body of [
    null,
    {},
    { isFavourite: "yes" },
    { moveToInbox: false },
    { canPublish: true },
    { isFavourite: true, canPublish: true },
  ]) {
    expect((await update(mine._id, body)).status).toBe(400);
  }
  getServerSession.mockResolvedValue(null);
  expect((await update(mine._id, { isFavourite: true })).status).toBe(401);

  expect((await getInbox("bob"))[0]).toMatchObject({ isFiltered: true });
  expect((await getInbox())[0]).toEqual({
    _id: mine._id,
    recipientId: mine.recipientId,
    content: "old",
    createdAt: mine.createdAt,
  });
});
