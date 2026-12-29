import type { Types } from "mongoose";
import { resend } from "@/lib/resend";
import { EMAIL_FROM, getBaseUrl } from "@/lib/site";
import UserModel from "@/model/User";
import NewMessageEmail from "../../emails/NewMessageEmail";

/**
 * Emails the user about a new message, once until they next open their inbox.
 * Never throws: the message is already saved, so a failed email is only logged.
 */
export async function sendMessageAlert(userId: Types.ObjectId): Promise<void> {
  try {
    // One update, so messages arriving together send one email.
    const user = await UserModel.findOneAndUpdate(
      {
        _id: userId,
        isVerified: true,
        emailAlerts: true,
        alertSent: { $ne: true },
      },
      { alertSent: true },
    );
    if (!user) {
      return;
    }

    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: user.email,
      subject: "You have a new anonymous message",
      react: NewMessageEmail({
        username: user.username,
        inboxUrl: `${getBaseUrl()}/dashboard`,
      }),
    });
    if (error) {
      // Lets the next message try again.
      await UserModel.updateOne({ _id: userId }, { $unset: { alertSent: 1 } });
      throw new Error(error.message);
    }
  } catch (err) {
    console.error(
      "Error sending a message alert:",
      err instanceof Error ? err.message : err,
    );
  }
}
