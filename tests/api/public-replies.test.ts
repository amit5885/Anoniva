import { beforeEach, describe, expect, it } from "vitest";
import { createUser } from "../setup/helpers";
import UserModel from "@/model/User";
import { GET } from "@/app/api/public-replies/route";

const get = (query: string) =>
  GET(new Request(`http://localhost/api/public-replies?${query}`));
const contents = (page: { replies: { content: string }[] }) =>
  page.replies.map((r) => r.content);

const published = (n: number) => ({
  content: `q${n}`,
  reply: `a${n}`,
  canPublish: true,
  createdAt: new Date("2020-01-01"),
  repliedAt: new Date(Date.UTC(2026, 0, n)),
});

const setMessages = (messages: object[]) =>
  UserModel.updateOne({ username: "alice" }, { $set: { messages } });

beforeEach(async () => {
  await createUser();
});

describe("GET /api/public-replies", () => {
  it("shows only published messages", async () => {
    await setMessages([
      published(1),
      { content: "private", canPublish: true },
      // These can't be created through the API; the page must hide them anyway.
      { ...published(2), isFiltered: true },
      { ...published(3), canPublish: undefined },
    ]);
    expect(await (await get("username=alice")).json()).toEqual({
      success: true,
      hasMore: false,
      replies: [
        { content: "q1", reply: "a1", repliedAt: "2026-01-01T00:00:00.000Z" },
      ],
    });
  });

  it("pages through replies, newest first, without gaps or repeats", async () => {
    await setMessages(Array.from({ length: 21 }, (_, i) => published(i + 1)));
    const seen: string[] = [];
    let before = "";
    for (const size of [10, 10, 1]) {
      const page = await (await get(`username=alice${before}`)).json();
      expect(page.replies).toHaveLength(size);
      expect(page.hasMore).toBe(size === 10);
      seen.push(...contents(page));
      before = `&before=${page.replies.at(-1).repliedAt}`;
    }
    expect(seen).toEqual(Array.from({ length: 21 }, (_, i) => `q${21 - i}`));
  });

  it("does not offer another page after exactly 10 replies", async () => {
    await setMessages(Array.from({ length: 10 }, (_, i) => published(i + 1)));
    expect((await (await get("username=alice")).json()).hasMore).toBe(false);
  });

  it("returns an empty page when nothing is published", async () => {
    expect(await (await get("username=alice")).json()).toEqual({
      success: true,
      replies: [],
      hasMore: false,
    });
  });

  it("refuses unknown and unverified users and bad queries", async () => {
    await createUser({
      username: "carol",
      email: "carol@example.com",
      isVerified: false,
    });
    expect((await get("username=ghost")).status).toBe(404);
    expect((await get("username=carol")).status).toBe(404);
    expect((await get("")).status).toBe(400);
    expect((await get("username=alice&before=yesterday")).status).toBe(400);
  });
});
