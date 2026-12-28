import bcrypt from "bcryptjs";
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
    messages: [],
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
