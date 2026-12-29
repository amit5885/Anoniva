import { z } from "zod";

export const updateMessageSchema = z.union([
  z.strictObject({ isFavourite: z.boolean() }),
  z.strictObject({ moveToInbox: z.literal(true) }),
]);

export const readMessagesSchema = z.object({
  ids: z
    .array(z.string().regex(/^[0-9a-f]{24}$/))
    .min(1)
    .max(100),
});
