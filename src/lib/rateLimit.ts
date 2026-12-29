import { NextResponse } from "next/server";
import { keyedHash } from "@/lib/keyedHash";
import RateLimitModel from "@/model/RateLimit";

export const TOO_MANY_ATTEMPTS = "Too many attempts, please try again later";

const MINUTE = 60_000;

const LIMITS = {
  sendMessage: { max: 20, windowMs: 10 * MINUTE },
  suggestMessages: { max: 10, windowMs: 10 * MINUTE },
  reportMessage: { max: 20, windowMs: 60 * MINUTE },
  verifyCode: { max: 10, windowMs: 15 * MINUTE },
  signupPerIp: { max: 20, windowMs: 60 * MINUTE },
  signupPerEmail: { max: 5, windowMs: 60 * MINUTE },
  resendCodePerIp: { max: 20, windowMs: 60 * MINUTE },
  forgotPasswordPerIp: { max: 20, windowMs: 60 * MINUTE },
  forgotPasswordPerEmail: { max: 5, windowMs: 60 * MINUTE },
  resetPasswordPerIp: { max: 20, windowMs: 60 * MINUTE },
  loginPerIp: { max: 50, windowMs: 15 * MINUTE },
  loginPerIpAndAccount: { max: 10, windowMs: 15 * MINUTE },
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

  const { count } = await RateLimitModel.findOneAndUpdate(
    { _id: `${action}:${keyedHash(identifier)}:${window}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowEnd) } },
    { upsert: true, returnDocument: "after" },
  );

  return count > max ? Math.ceil((windowEnd - now) / 1000) : null;
}

/**
 * Reads the client IP from the x-forwarded-for value. Relies on the hosting
 * proxy to set it (Vercel overwrites any value the client sends).
 */
export function parseClientIp(forwardedFor: string | null | undefined): string {
  return forwardedFor?.split(",")[0].trim() || "unknown";
}

export function getClientIp(request: Request): string {
  return parseClientIp(request.headers.get("x-forwarded-for"));
}

export function tooManyAttempts(retryAfter: number) {
  return NextResponse.json(
    { success: false, message: TOO_MANY_ATTEMPTS },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
