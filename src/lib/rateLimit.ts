import { createHmac } from "node:crypto";
import RateLimitModel from "@/model/RateLimit";

const MINUTE = 60_000;

const LIMITS = {
  sendMessage: { max: 20, windowMs: 10 * MINUTE },
  suggestMessages: { max: 10, windowMs: 10 * MINUTE },
  verifyCode: { max: 10, windowMs: 15 * MINUTE },
} as const;

/**
 * Counts one attempt and returns the seconds to wait if the caller is over
 * the limit, or null if the attempt is allowed. Requires a DB connection.
 *
 * Uses fixed windows, so a burst across a window boundary can reach twice the
 * limit. The identifier is stored only as a keyed hash, because senders are
 * promised anonymity.
 */
export async function checkRateLimit(
  action: keyof typeof LIMITS,
  identifier: string,
): Promise<number | null> {
  const { max, windowMs } = LIMITS[action];
  const now = Date.now();
  const window = Math.floor(now / windowMs);
  const windowEnd = (window + 1) * windowMs;

  const hash = createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "")
    .update(identifier)
    .digest("hex");

  const { count } = await RateLimitModel.findOneAndUpdate(
    { _id: `${action}:${hash}:${window}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowEnd) } },
    { upsert: true, returnDocument: "after" },
  );

  return count > max ? Math.ceil((windowEnd - now) / 1000) : null;
}

/**
 * Relies on the hosting proxy to set x-forwarded-for (Vercel overwrites any
 * value the client sends).
 */
export function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown"
  );
}
