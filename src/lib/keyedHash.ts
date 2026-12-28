import { createHmac } from "node:crypto";

/** One-way code for values we must compare but never store, such as IPs. */
export function keyedHash(value: string): string {
  return createHmac("sha256", process.env.NEXTAUTH_SECRET ?? "")
    .update(value)
    .digest("hex");
}
