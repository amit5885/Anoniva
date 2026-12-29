import { beforeEach, describe, expect, it, vi } from "vitest";
import { addMessages, createUser, listRequest } from "../setup/helpers";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));

import { GET } from "@/app/api/get-messages/route";

const list = async (params: Record<string, string> = {}) => {
  const res = await GET(listRequest(String(new URLSearchParams(params))));
  const page = await res.json();
  return {
    ...page,
    status: res.status,
    contents: page.messages?.map((m: { content: string }) => m.content),
  };
};

beforeEach(async () => {
  getServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });
  await createUser();
});

describe("paging", () => {
  it("covers every message once, even when many share a time", async () => {
    const createdAt = new Date("2026-01-01");
    await addMessages(
      "alice",
      Array.from({ length: 45 }, (_, i) => ({ content: `m${i}`, createdAt })),
    );
    const seen: string[] = [];
    let cursor: string | undefined;
    for (const size of [20, 20, 5]) {
      const page = await list(cursor ? { cursor } : {});
      expect(page.contents).toHaveLength(size);
      expect(page.counts.inbox).toBe(45);
      seen.push(...page.contents);
      cursor = page.nextCursor ?? undefined;
    }
    expect(cursor).toBeUndefined();
    expect(seen).toEqual(Array.from({ length: 45 }, (_, i) => `m${44 - i}`));
  });

  it("is not disturbed by messages that arrive or go in between", async () => {
    const created = await addMessages(
      "alice",
      Array.from({ length: 25 }, (_, i) => ({
        content: `m${i}`,
        createdAt: new Date(Date.UTC(2026, 0, i + 1)),
      })),
    );
    const { nextCursor } = await list();
    await addMessages("alice", [{ content: "just arrived" }]);
    await created[5].deleteOne(); // the last message of the first page
    expect((await list({ cursor: nextCursor })).contents).toEqual([
      "m4",
      "m3",
      "m2",
      "m1",
      "m0",
    ]);
  });

  it("offers no next page after exactly 20 messages", async () => {
    await addMessages("alice", Array.from({ length: 20 }, () => ({ content: "hi" })));
    expect((await list()).nextCursor).toBeNull();
  });
});

describe("search", () => {
  beforeEach(async () => {
    await addMessages("alice", [
      { content: "Do you like Pizza?" },
      { content: "Favourite food?", reply: "pizza, always", canPublish: true },
      { content: "pizza, idiot", isFiltered: true },
      { content: "50% off (really)" },
      { content: "नमस्ते दोस्त" },
    ]);
    await createUser({ username: "bob", email: "bob@example.com" });
    await addMessages("bob", [{ content: "secret pizza" }]);
  });

  it("finds messages and replies in any case, only in the user's own inbox", async () => {
    const page = await list({ q: " PIZZA " });
    expect(page.contents.sort()).toEqual(["Do you like Pizza?", "Favourite food?"]);
    expect(page.counts).toMatchObject({ inbox: 2, filtered: 1 });
    expect((await list({ q: "pizza", view: "filtered" })).contents).toEqual([
      "pizza, idiot",
    ]);
  });

  it("treats special characters as plain text", async () => {
    expect((await list({ q: "(really)" })).contents).toEqual(["50% off (really)"]);
    expect((await list({ q: ".*" })).contents).toEqual([]);
    expect((await list({ q: "[" })).contents).toEqual([]);
    expect((await list({ q: "दोस्त" })).contents).toEqual(["नमस्ते दोस्त"]);
  });

  it("works together with paging", async () => {
    await addMessages("alice", Array.from({ length: 25 }, (_, i) => ({ content: `cat ${i}` })));
    const first = await list({ q: "cat" });
    const second = await list({ q: "cat", cursor: first.nextCursor });
    expect(first.contents).toHaveLength(20);
    expect(second.contents).toHaveLength(5);
    expect(new Set([...first.contents, ...second.contents]).size).toBe(25);
  });
});

it.each<Record<string, string>>([
  { view: "other" },
  { q: "x".repeat(101) },
  { cursor: "nonsense" },
  { cursor: "1_zzzzzzzzzzzzzzzzzzzzzzzz" },
])("refuses invalid parameters: %j", async (params) => {
  expect((await list(params)).status).toBe(400);
});
