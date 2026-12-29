import type { ReactElement } from "react";
import { resend } from "@/lib/resend";
import { EMAIL_FROM, getBaseUrl, SITE_NAME } from "@/lib/site";
import PasswordChangedEmail from "../../emails/PasswordChangedEmail";
import PasswordResetEmail from "../../emails/PasswordResetEmail";

/** Never throws: these run after the response, so failures are only logged. */
async function send(to: string, subject: string, react: ReactElement) {
  try {
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject,
      react,
    });
    if (error) {
      throw new Error(error.message);
    }
  } catch (err) {
    console.error(
      `Error sending "${subject}":`,
      err instanceof Error ? err.message : err,
    );
  }
}

export function sendPasswordResetEmail(
  email: string,
  username: string,
  token: string,
  minutesValid: number,
): Promise<void> {
  return send(
    email,
    `Reset your ${SITE_NAME} password`,
    PasswordResetEmail({
      username,
      resetUrl: `${getBaseUrl()}/reset-password?token=${token}`,
      minutesValid,
    }),
  );
}

export function sendPasswordChangedEmail(
  email: string,
  username: string,
): Promise<void> {
  return send(
    email,
    `Your ${SITE_NAME} password was changed`,
    PasswordChangedEmail({
      username,
      forgotUrl: `${getBaseUrl()}/forgot-password`,
    }),
  );
}
