import { z } from "zod";

export const messageSchema = z.object({
  content: z
    .string()
    .min(2, { message: "Content must be at least of 2 characters" })
    .max(300, { message: "Content must be less than 300 characters" }),
});

export const sendMessageSchema = messageSchema.extend({
  username: z.string().min(1, { message: "Username is required" }),
});
