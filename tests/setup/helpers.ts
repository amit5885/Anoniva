import bcrypt from "bcryptjs";
import MessageModel, { type Message } from "@/model/Message";
import UserModel from "@/model/User";

export const PASSWORD = "correct-horse";

export function createUser(overrides: Record<string, unknown> = {}) {
  return UserModel.create({
    username: "alice",
    email: "alice@example.com",
    password: bcrypt.hashSync(PASSWORD, 4),
    verifyCode: "123456",
    verifyCodeExpiry: new Date(Date.now() + 15 * 60_000),
    isVerified: true,
    isAcceptingMessages: true,
    ...overrides,
  });
}

export function jsonRequest(
  body: unknown,
  { ip = "203.0.113.1", method = "POST" } = {},
) {
  return new Request("http://localhost/api/test", {
    method,
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

export const listRequest = (query = "") =>
  new Request(`http://localhost/api/get-messages?${query}`);

export async function addMessages(username: string, messages: Partial<Message>[]) {
  const user = await UserModel.exists({ username });
  return MessageModel.create(
    messages.map((message) => ({ recipientId: user!._id, ...message })),
  );
}

/** Stored messages of a user, oldest first. */
export async function getInbox(username = "alice") {
  const user = await UserModel.exists({ username });
  return MessageModel.find({ recipientId: user!._id }).sort({ _id: 1 }).lean();
}
