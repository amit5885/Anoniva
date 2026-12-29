import { z } from "zod";

export const emailAlertsSchema = z.object({
  emailAlerts: z.boolean(),
});
