import { z } from "zod";

export const filterMessageSchema = z.object({
  filterMessages: z.boolean(),
});
