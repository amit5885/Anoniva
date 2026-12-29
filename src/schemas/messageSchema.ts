import { z } from "zod";

export const MAX_MESSAGE_LENGTH = 300;

export const messageSchema = z.object({
  content: z
    .string()
    .min(2, { message: "Message must be at least 2 characters" })
    .max(MAX_MESSAGE_LENGTH, {
      message: `Message can't be longer than ${MAX_MESSAGE_LENGTH} characters`,
    }),
});

export const sendMessageSchema = messageSchema.extend({
  username: z.string().min(1, { message: "Username is required" }),
});
