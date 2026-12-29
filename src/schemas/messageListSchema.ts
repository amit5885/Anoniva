import { z } from "zod";

export const MESSAGE_VIEWS = ["inbox", "favourites", "filtered"] as const;
export type MessageView = (typeof MESSAGE_VIEWS)[number];

export const MAX_SEARCH_LENGTH = 100;

export const messageListSchema = z.object({
  view: z.enum(MESSAGE_VIEWS).default("inbox"),
  q: z.string().trim().max(MAX_SEARCH_LENGTH).default(""),
  // Position of the last message on the previous page: "<time>_<id>"
  cursor: z
    .string()
    .regex(/^\d{1,15}_[0-9a-f]{24}$/)
    .optional(),
});
