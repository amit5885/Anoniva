import { afterEach, describe, expect, it, vi } from "vitest";
import RateLimitModel from "@/model/RateLimit";
import { checkRateLimit } from "@/lib/rateLimit";

afterEach(() => {
  vi.useRealTimers();
});

describe("checkRateLimit", () => {
  it("counts simultaneous attempts exactly", async () => {
    const results = await Promise.all(
      Array.from({ length: 30 }, () => checkRateLimit("suggestMessages", "ip")),
    );
    expect(results.filter((r) => r === null)).toHaveLength(10);
  });

  it("allows attempts again in the next window", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-01-01T00:00:00Z") });
    for (let i = 0; i < 10; i++) await checkRateLimit("verifyCode", "alice");
    expect(await checkRateLimit("verifyCode", "alice")).toBe(15 * 60);

    vi.setSystemTime(new Date("2026-01-01T00:15:00Z"));
    expect(await checkRateLimit("verifyCode", "alice")).toBeNull();
  });

  it("never stores the raw identifier and expires records", async () => {
    await checkRateLimit("sendMessage", "203.0.113.9");
    const [record] = await RateLimitModel.find().lean();
    expect(JSON.stringify(record)).not.toContain("203.0.113.9");

    await RateLimitModel.init();
    const indexes = await RateLimitModel.collection.indexes();
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
    );
  });
});
