import { randomInt } from "node:crypto";

const CODE_LIFETIME_MS = 15 * 60_000;
const RESEND_WAIT_MS = 60_000;

/** The user fields for a new verification code. */
export function createVerifyCode() {
  return {
    verifyCode: randomInt(100000, 1000000).toString(),
    verifyCodeExpiry: new Date(Date.now() + CODE_LIFETIME_MS),
  };
}

/** A new code may be sent once the current one expires at or before this time. */
export function resendCutoff(): Date {
  return new Date(Date.now() + CODE_LIFETIME_MS - RESEND_WAIT_MS);
}
