import MessageModel from "@/model/Message";
import UserModel, { type User } from "@/model/User";

/**
 * Checks that a new account may use this username and email, and frees the
 * username if an unfinished signup held it for too long. Returns the reason if
 * they can't be used, or null.
 */
export async function claimUsername(
  username: string,
  email: string,
): Promise<string | null> {
  const now = new Date();
  const usernameHolder = await UserModel.findOne({ username });
  const heldByOther = usernameHolder && usernameHolder.email !== email;

  if (heldByOther && usernameHolder.isVerified) {
    return "User already exists";
  }
  if (heldByOther && usernameHolder.verifyCodeExpiry > now) {
    return "Username is reserved by an unfinished signup, please try again in 15 minutes";
  }
  if (await UserModel.exists({ email, isVerified: true })) {
    return "User already exists";
  }

  if (heldByOther) {
    // The filter is repeated so an account that has changed since the check is
    // kept.
    const { deletedCount } = await UserModel.deleteOne({
      _id: usernameHolder._id,
      isVerified: false,
      verifyCodeExpiry: { $lte: now },
    });
    if (deletedCount === 1) {
      await MessageModel.deleteMany({ recipientId: usernameHolder._id });
    }
  }
  return null;
}

type SignupFields = Pick<
  User,
  "username" | "password" | "verifyCode" | "verifyCodeExpiry" | "isVerified"
>;

/** Creates the account, or replaces an unfinished signup with the same email. */
export async function saveSignup(
  email: string,
  fields: SignupFields,
): Promise<void> {
  const pending = await UserModel.findOneAndUpdate(
    { email, isVerified: false },
    fields,
  );
  if (!pending) {
    await UserModel.create({
      ...fields,
      email,
      isAcceptingMessages: true,
      emailAlerts: true,
    });
  }
}
