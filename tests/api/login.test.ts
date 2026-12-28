import { describe, expect, it, vi } from "vitest";
import type { CredentialsConfig } from "next-auth/providers/credentials";
import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import RateLimitModel from "@/model/RateLimit";
import { createUser, PASSWORD } from "../setup/helpers";

// NextAuth keeps the configured callback under `options`.
const { authorize } = (
  authOptions.providers[0] as unknown as { options: CredentialsConfig }
).options;

const login = (identifier: unknown, password: unknown, ip = "203.0.113.1") =>
  authorize({ identifier, password } as Record<string, string>, {
    headers: { "x-forwarded-for": ip },
  });

describe("login", () => {
  it("accepts a username or an email", async () => {
    await createUser();
    expect(await login("alice", PASSWORD)).toMatchObject({ username: "alice" });
    expect(await login("alice@example.com", PASSWORD)).toMatchObject({
      username: "alice",
    });
  });

  it("refuses a wrong password, unknown user and unverified user", async () => {
    await createUser();
    await createUser({
      username: "carol",
      email: "carol@example.com",
      isVerified: false,
    });
    expect(await login("alice", "wrong-password")).toBeNull();
    expect(await login("ghost", PASSWORD)).toBeNull();
    expect(await login("carol", PASSWORD)).toBeNull();
  });

  it.each([{ $ne: null }, { $regex: "^a" }, null, 5])(
    "refuses a crafted identifier: %j",
    async (identifier) => {
      await createUser();
      expect(await login(identifier, PASSWORD)).toBeNull();
    },
  );

  it("limits guesses from one sender without locking the owner out", async () => {
    await createUser();
    for (let i = 0; i < 10; i++) {
      expect(await login("alice", "wrong-password", "198.51.100.1")).toBeNull();
    }
    await expect(login("alice", PASSWORD, "198.51.100.1")).rejects.toThrow(
      "Too many",
    );
    expect(await login("alice", PASSWORD, "198.51.100.2")).not.toBeNull();
  });

  it("limits one sender trying many accounts", async () => {
    for (let i = 0; i < 50; i++) await login(`user${i}`, "x", "198.51.100.1");
    await expect(login("user50", "x", "198.51.100.1")).rejects.toThrow("Too many");
  });

  it("does not reveal database errors", async () => {
    const query = vi
      .spyOn(RateLimitModel, "findOneAndUpdate")
      .mockRejectedValue(new Error("connect ECONNREFUSED db.internal"));
    try {
      expect(await login("alice", PASSWORD)).toBeNull();
    } finally {
      query.mockRestore();
    }
  });
});
