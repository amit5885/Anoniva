import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { sendPasswordResetEmail } from "@/helpers/sendPasswordEmails";
import { keyedHash } from "@/lib/keyedHash";
import UserModel from "@/model/User";

const LINK_MINUTES = 30;

/**
 * Emails a reset link if the address has a verified account. A new link
 * replaces the previous one. Only the token's hash is stored, so a leaked
 * database can't be used to reset passwords.
 */
export async function sendResetLink(email: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const user = await UserModel.findOneAndUpdate(
    { email, isVerified: true },
    {
      resetTokenHash: keyedHash(token),
      resetTokenExpiry: new Date(Date.now() + LINK_MINUTES * 60_000),
    },
  );
  if (user) {
    await sendPasswordResetEmail(
      user.email,
      user.username,
      token,
      LINK_MINUTES,
    );
  }
}

/**
 * Sets the new password, uses up the link and ends every login of the account.
 * Returns the account, or null if the link is not valid.
 */
export async function resetPassword(token: string, password: string) {
  const validLink = () => ({
    resetTokenHash: keyedHash(token),
    resetTokenExpiry: { $gt: new Date() },
  });

  // Checked first because hashing a password is slow.
  if (!(await UserModel.exists(validLink()))) {
    return null;
  }
  const passwordHash = await bcrypt.hash(password, 10);

  // One update, so a link used twice at the same time works only once.
  return UserModel.findOneAndUpdate(validLink(), {
    $set: { password: passwordHash },
    $unset: { resetTokenHash: 1, resetTokenExpiry: 1 },
    $inc: { sessionVersion: 1 },
  });
}
