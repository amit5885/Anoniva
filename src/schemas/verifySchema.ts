import { z } from "zod";

export const verifySchema = z.object({
  code: z.string().length(6, "Verification code must be 6 digits"),
});

export const verifyRequestSchema = verifySchema.extend({
  username: z.string().min(1, { message: "Username is required" }),
});

export const resendCodeSchema = verifyRequestSchema.pick({ username: true });
