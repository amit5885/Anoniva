import { resend } from "@/lib/resend";
import { EMAIL_FROM, SITE_NAME } from "@/lib/site";
import type { Report } from "@/model/Report";
import { REPORT_REASONS } from "@/schemas/reportSchema";
import ReportEmail from "../../emails/ReportEmail";

/** Never throws: the report is already saved, so a failed email is only logged. */
export async function sendReportEmail(report: Report): Promise<void> {
  const to = process.env.REPORT_EMAIL;
  if (!to) {
    return;
  }

  const reason = REPORT_REASONS[report.reason];
  try {
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `${SITE_NAME} message reported: ${reason}`,
      react: ReportEmail({
        reportId: String(report._id),
        reason,
        recipientUsername: report.recipientUsername,
        sentAt: report.sentAt,
        content: report.content,
      }),
    });
    if (error) {
      throw new Error(error.message);
    }
  } catch (err) {
    console.error(
      `Error sending email for report ${report._id}:`,
      err instanceof Error ? err.message : err,
    );
  }
}
