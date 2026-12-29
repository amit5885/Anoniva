import { beforeEach, describe, expect, it, vi } from "vitest";
import { addMessages, createUser, getInbox, jsonRequest, listRequest } from "../setup/helpers";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));

import { GET as getMessages } from "@/app/api/get-messages/route";
import { DELETE as deleteMessage } from "@/app/api/delete-message/[messageid]/route";
import {
  GET as getAccepting,
  POST as setAccepting,
} from "@/app/api/accept-messages/route";

const remove = (messageid: string) =>
  deleteMessage(new Request("http://localhost", { method: "DELETE" }), {
    params: Promise.resolve({ messageid }),
  });

beforeEach(() => {
  getServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });
});

describe("inbox", () => {
  it("requires a session", async () => {
    getServerSession.mockResolvedValue(null);
    expect((await getMessages(listRequest())).status).toBe(401);
    expect((await getAccepting())!.status).toBe(401);
    expect((await setAccepting(jsonRequest({ acceptMessages: true })))!.status).toBe(401);
    expect((await remove("0".repeat(24))).status).toBe(401);
  });

  it("returns an empty list, not an error, for a new user", async () => {
    await createUser();
    const res = await getMessages(listRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      success: true,
      messages: [],
      nextCursor: null,
      counts: { inbox: 0, favourites: 0, filtered: 0, unread: 0 },
    });
  });

  it("lists messages newest first", async () => {
    await createUser();
    await addMessages("alice", [
      { content: "old", createdAt: new Date("2026-01-01") },
      { content: "new", createdAt: new Date("2026-02-01") },
    ]);
    const { messages } = await (await getMessages(listRequest())).json();
    expect(messages.map((m: { content: string }) => m.content)).toEqual(["new", "old"]);
  });

  it("deletes only the owner's message", async () => {
    await createUser();
    await createUser({ username: "bob", email: "bob@example.com" });
    const [mine] = await addMessages("alice", [{ content: "mine" }]);
    const [bobs] = await addMessages("bob", [{ content: "bob's" }]);

    expect((await getMessages(listRequest()).then((res) => res.json())).messages).toHaveLength(1);
    expect((await remove(String(bobs._id))).status).toBe(404);
    expect((await remove("not-an-id")).status).toBe(404);
    expect((await remove(String(mine._id))).status).toBe(200);
    expect(await getInbox("alice")).toHaveLength(0);
    expect(await getInbox("bob")).toHaveLength(1);
  });

  it("turns receiving messages off and on", async () => {
    await createUser();
    for (const value of [false, true]) {
      await setAccepting(jsonRequest({ acceptMessages: value }));
      expect((await (await getAccepting())!.json()).isAcceptingMessages).toBe(value);
    }
  });
});
