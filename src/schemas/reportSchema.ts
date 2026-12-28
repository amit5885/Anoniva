import { z } from "zod";

export const REPORT_REASONS = {
  harassment: "Harassment or bullying",
  threat: "Threat of harm",
  spam: "Spam or scam",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;

export const reportSchema = z.object({
  reason: z.enum(Object.keys(REPORT_REASONS) as ReportReason[], {
    error: "Please choose a reason",
  }),
});
