// Moves messages stored inside user records to the "messages" collection.
//
//   node --env-file=.env scripts/move-messages.mjs               copy
//   node --env-file=.env scripts/move-messages.mjs --delete-old  remove old copies
//
// Run the copy once the new version is live everywhere. It is safe to rerun: a
// finished user is marked with messagesMovedAt, so messages deleted since then
// don't come back, and only messages that arrived later are copied.
import { pathToFileURL } from "node:url";
import mongoose from "mongoose";

const BATCH_SIZE = 1000;

function notMoved({ messages = [], messagesMovedAt }) {
  return messagesMovedAt
    ? messages.filter((message) => message.createdAt > messagesMovedAt)
    : messages;
}

function usersWithOldMessages(db) {
  return db
    .collection("users")
    .find(
      { "messages.0": { $exists: true } },
      { projection: { messages: 1, messagesMovedAt: 1 } },
    );
}

export async function moveMessages(db) {
  const messages = db.collection("messages");
  const result = { users: 0, messages: 0, failedUsers: [] };

  // Taken before reading, so anything that arrives later is still picked up.
  const startedAt = new Date();
  for await (const user of usersWithOldMessages(db)) {
    const pending = notMoved(user);
    if (pending.length === 0) {
      continue;
    }

    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      await messages.bulkWrite(
        pending.slice(i, i + BATCH_SIZE).map(({ _id, ...fields }) => ({
          updateOne: {
            filter: { _id },
            // Leaves a message alone if an earlier run already copied it.
            update: { $setOnInsert: { ...fields, recipientId: user._id } },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }

    let copied = 0;
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      copied += await messages.countDocuments({
        recipientId: user._id,
        _id: { $in: pending.slice(i, i + BATCH_SIZE).map(({ _id }) => _id) },
      });
    }
    if (copied !== pending.length) {
      result.failedUsers.push(String(user._id));
      continue;
    }

    await db
      .collection("users")
      .updateOne({ _id: user._id }, { $set: { messagesMovedAt: startedAt } });
    result.users += 1;
    result.messages += copied;
  }
  return result;
}

export async function deleteOldMessages(db) {
  for await (const user of usersWithOldMessages(db)) {
    if (notMoved(user).length > 0) {
      throw new Error(
        "Some messages have not been copied yet. Run the copy first. Nothing was deleted.",
      );
    }
  }
  const { modifiedCount } = await db
    .collection("users")
    .updateMany(
      { messages: { $exists: true } },
      { $unset: { messages: "", messagesMovedAt: "" } },
    );
  return modifiedCount;
}

async function main() {
  const option = process.argv[2];
  if (process.argv.length > 3 || (option && option !== "--delete-old")) {
    throw new Error(`Unknown option. The only option is --delete-old.`);
  }
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not set");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const { db } = mongoose.connection;
    console.log(`Database: ${db.databaseName}`);

    if (option === "--delete-old") {
      console.log(`Removed old copies from ${await deleteOldMessages(db)} users.`);
      return;
    }
    const { users, messages, failedUsers } = await moveMessages(db);
    console.log(`Copied ${messages} messages for ${users} users.`);
    if (failedUsers.length > 0) {
      throw new Error(
        `Counts did not match for these users, run again: ${failedUsers.join(", ")}`,
      );
    }
    console.log("All counts match. The old copies are still there.");
  } finally {
    await mongoose.disconnect();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
