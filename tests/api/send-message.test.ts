import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/send-message/route";
import UserModel from "@/model/User";
import { createUser, jsonRequest } from "../setup/helpers";

const storedMessages = async (username = "alice") =>
  (await UserModel.findOne({ username }))!.messages.map((m) => m.content);

describe("POST /api/send-message", () => {
  it("delivers an anonymous message", async () => {
    await createUser();
    const res = await POST(jsonRequest({ username: "alice", content: "hello" }));
    expect(res.status).toBe(200);
    expect(await storedMessages()).toEqual(["hello"]);
  });

  it("accepts exactly 300 characters and rejects 301", async () => {
    await createUser();
    const ok = await POST(
      jsonRequest({ username: "alice", content: "x".repeat(300) }),
    );
    const tooLong = await POST(
      jsonRequest({ username: "alice", content: "x".repeat(301) }),
    );
    expect(ok.status).toBe(200);
    expect(tooLong.status).toBe(400);
    expect(await storedMessages()).toHaveLength(1);
  });

  it.each([{ $ne: null }, { $gt: "" }, ["alice"], 5, null, ""])(
    "rejects a crafted username: %j",
    async (username) => {
      await createUser();
      const res = await POST(jsonRequest({ username, content: "hello" }));
      expect(res.status).toBe(400);
      expect(await storedMessages()).toEqual([]);
    },
  );

  it.each([undefined, "", "x", 42, { a: 1 }])(
    "rejects invalid content: %j",
    async (content) => {
      await createUser();
      const res = await POST(jsonRequest({ username: "alice", content }));
      expect(res.status).toBe(400);
      expect(await storedMessages()).toEqual([]);
    },
  );

  it("returns 404 for an unknown user", async () => {
    const res = await POST(jsonRequest({ username: "ghost", content: "hello" }));
    expect(res.status).toBe(404);
  });

  it("returns 403 when the user has paused messages", async () => {
    await createUser({ isAcceptingMessages: false });
    const res = await POST(jsonRequest({ username: "alice", content: "hello" }));
    expect(res.status).toBe(403);
    expect(await storedMessages()).toEqual([]);
  });

  it("limits one sender without blocking others", async () => {
    await createUser();
    const send = (ip: string) =>
      POST(jsonRequest({ username: "alice", content: "hello" }, { ip }));

    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await send("198.51.100.1")).status);

    expect(statuses.slice(0, 20)).toEqual(Array(20).fill(200));
    expect(statuses[20]).toBe(429);
    expect((await send("198.51.100.2")).status).toBe(200);
  });
});
