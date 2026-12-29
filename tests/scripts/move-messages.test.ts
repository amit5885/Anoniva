import mongoose, { Types } from "mongoose";
import { describe, expect, it } from "vitest";
import { createUser, getInbox } from "../setup/helpers";
import MessageModel from "@/model/Message";
import UserModel from "@/model/User";
import { deleteOldMessages, moveMessages } from "../../scripts/move-messages.mjs";

const db = () => mongoose.connection.db!;
const oldMessage = (content: string, extra: object = {}) => ({
  _id: new Types.ObjectId(),
  content,
  createdAt: new Date("2026-01-01"),
  ...extra,
});

/** Writes messages the way the old version stored them. */
async function addOldMessages(username: string, messages: object[]) {
  await UserModel.collection.updateOne(
    { username },
    { $push: { messages: { $each: messages } } } as object,
  );
}
const rawUser = (username = "alice") => UserModel.collection.findOne({ username });

describe("move-messages script", () => {
  it("copies every field and keeps the originals", async () => {
    await createUser();
    await createUser({ username: "bob", email: "bob@example.com" });
    const forAlice = [
      oldMessage("plain"),
      oldMessage("answered", {
        canPublish: true,
        reply: "yes",
        repliedAt: new Date("2026-02-01"),
      }),
      oldMessage("nasty", { canPublish: true, isFiltered: true }),
    ];
    const forBob = [oldMessage("hi bob")];
    await addOldMessages("alice", forAlice);
    await addOldMessages("bob", forBob);

    expect(await moveMessages(db())).toEqual({
      users: 2,
      messages: 4,
      failedUsers: [],
    });
    const alice = (await rawUser())!;
    expect(await getInbox("alice")).toEqual(
      forAlice.map((message) => ({ ...message, recipientId: alice._id })),
    );
    expect((await getInbox("bob")).map((m) => m.content)).toEqual(["hi bob"]);
    expect(alice.messages).toEqual(forAlice);
  });

  it("handles more messages than one batch", async () => {
    await createUser();
    await addOldMessages(
      "alice",
      Array.from({ length: 2500 }, (_, i) => oldMessage(`m${i}`)),
    );
    expect(await moveMessages(db())).toMatchObject({ messages: 2500 });
    expect(await MessageModel.countDocuments()).toBe(2500);
  });

  it("can be rerun without undoing changes made since", async () => {
    await createUser();
    const [deleted, answered] = [oldMessage("deleted"), oldMessage("answered")];
    await addOldMessages("alice", [deleted, answered]);
    await moveMessages(db());

    await MessageModel.deleteOne({ _id: deleted._id });
    await MessageModel.updateOne({ _id: answered._id }, { reply: "new reply" });
    expect(await moveMessages(db())).toMatchObject({ messages: 0 });
    expect(await getInbox()).toMatchObject([{ content: "answered", reply: "new reply" }]);
  });

  it("finishes a run that stopped halfway", async () => {
    await createUser();
    const messages = [oldMessage("one"), oldMessage("two")];
    await addOldMessages("alice", messages);
    const { _id } = (await rawUser())!;
    await MessageModel.create({ ...messages[0], recipientId: _id });

    expect(await moveMessages(db())).toMatchObject({ messages: 2, failedUsers: [] });
    expect((await getInbox()).map((m) => m.content)).toEqual(["one", "two"]);
  });

  it("picks up messages that reach the old version late", async () => {
    await createUser();
    await addOldMessages("alice", [oldMessage("early")]);
    await moveMessages(db());
    await addOldMessages("alice", [
      oldMessage("late", { createdAt: new Date(Date.now() + 1000) }),
    ]);

    await expect(deleteOldMessages(db())).rejects.toThrow("Nothing was deleted");
    expect((await rawUser())!.messages).toHaveLength(2);
    expect(await moveMessages(db())).toMatchObject({ messages: 1 });
    expect((await getInbox()).map((m) => m.content)).toEqual(["early", "late"]);
  });

  it("deletes old copies only after they were moved", async () => {
    await createUser();
    await createUser({ username: "bob", email: "bob@example.com" });
    await addOldMessages("alice", [oldMessage("one")]);
    await expect(deleteOldMessages(db())).rejects.toThrow("Nothing was deleted");
    expect((await rawUser())!.messages).toHaveLength(1);

    await moveMessages(db());
    expect(await deleteOldMessages(db())).toBe(1);
    const alice = await rawUser();
    expect(alice).not.toHaveProperty("messages");
    expect(alice).not.toHaveProperty("messagesMovedAt");
    expect(alice).toMatchObject({ email: "alice@example.com", isVerified: true });
    expect(await getInbox()).toHaveLength(1);
    expect(await moveMessages(db())).toMatchObject({ messages: 0 });
  });
});
