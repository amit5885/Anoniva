import { beforeEach, describe, expect, it, vi } from "vitest";
import { createUser, getInbox, jsonRequest, listRequest } from "../setup/helpers";
import UserModel from "@/model/User";
import { isAbusive } from "@/lib/messageFilter";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth/next", () => ({ getServerSession }));

import { POST as sendMessage } from "@/app/api/send-message/route";
import { GET as getMessages } from "@/app/api/get-messages/route";
import {
  GET as getSetting,
  POST as setSetting,
} from "@/app/api/filter-messages/route";

const send = (content: string) =>
  sendMessage(jsonRequest({ username: "alice", content }));
const filtered = async () =>
  (await getInbox()).map((m) => m.isFiltered ?? false);

beforeEach(async () => {
  getServerSession.mockResolvedValue({ user: { email: "alice@example.com" } });
  await createUser();
});

describe("isAbusive", () => {
  it.each([
    "fuck you",
    "FUUUUCK you",
    "you b!tch",
    "sh1t",
    "kill yourself",
    "just kys",
    "𝖋𝖚𝖈𝖐 you",
  ])("catches %j", (text) => {
    expect(isAbusive(text)).toBe(true);
  });

  it.each([
    "I live in Scunthorpe",
    "my class assignment",
    "the pilot left the cockpit",
    "shiitake mushrooms",
    "Have you read Moby Dick?",
    "was sex education useful at school?",
    "a chink in the armour",
    "What's a book, movie, or song that has had a lasting impact on you?",
    "how do I skill yourself up",
    "नमस्ते, कैसे हो? 👋",
  ])("allows %j", (text) => {
    expect(isAbusive(text)).toBe(false);
  });
});

describe("filtering messages", () => {
  it("marks abusive messages and gives the sender the usual reply", async () => {
    const normal = await (await send("nice work")).json();
    const abusive = await send("fuck you");
    expect(abusive.status).toBe(200);
    expect(await abusive.json()).toEqual(normal);
    expect(await filtered()).toEqual([false, true]);

    for (const [view, content] of [
      ["inbox", "nice work"],
      ["filtered", "fuck you"],
    ]) {
      const page = await (await getMessages(listRequest(`view=${view}`))).json();
      expect(page.messages.map((m: { content: string }) => m.content)).toEqual([content]);
      expect(page.counts).toMatchObject({ inbox: 1, filtered: 1 });
    }
  });

  it("is on for users created before the setting existed", async () => {
    await UserModel.collection.updateOne(
      { username: "alice" },
      { $unset: { filterMessages: "" } },
    );
    expect((await (await getSetting()).json()).filterMessages).toBe(true);
    await send("fuck you");
    expect(await filtered()).toEqual([true]);
  });

  it("can be turned off and on, affecting only new messages", async () => {
    await send("fuck you");
    expect((await setSetting(jsonRequest({ filterMessages: false }))).status).toBe(200);
    expect((await (await getSetting()).json()).filterMessages).toBe(false);
    await send("fuck you");
    await setSetting(jsonRequest({ filterMessages: true }));
    await send("fuck you");
    expect(await filtered()).toEqual([true, false, true]);
  });

  it("refuses invalid settings and signed-out users", async () => {
    for (const body of [{}, { filterMessages: "no" }, null]) {
      expect((await setSetting(jsonRequest(body))).status).toBe(400);
    }
    getServerSession.mockResolvedValue(null);
    expect((await getSetting()).status).toBe(401);
    expect((await setSetting(jsonRequest({ filterMessages: false }))).status).toBe(401);
    expect((await UserModel.findOne({ username: "alice" }))!.filterMessages).toBe(true);
  });
});
