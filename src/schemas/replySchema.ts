import { z } from "zod";

export const MAX_REPLY_LENGTH = 500;

export const replySchema = z.object({
  reply: z
    .string({ error: "Reply can't be empty" })
    .trim()
    .min(1, { error: "Reply can't be empty" })
    .max(MAX_REPLY_LENGTH, {
      error: `Reply can't be longer than ${MAX_REPLY_LENGTH} characters`,
    }),
});
