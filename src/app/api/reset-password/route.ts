import { after, NextResponse } from "next/server";
import { sendPasswordChangedEmail } from "@/helpers/sendPasswordEmails";
import dbConnect from "@/lib/dbconnect";
import { resetPassword } from "@/lib/passwordReset";
import { checkRateLimit, getClientIp, tooManyAttempts } from "@/lib/rateLimit";
import { resetPasswordSchema } from "@/schemas/passwordResetSchema";

export async function POST(request: Request) {
  try {
    await dbConnect();
    const parsed = resetPasswordSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const retryAfter = await checkRateLimit(
      "resetPasswordPerIp",
      getClientIp(request),
    );
    if (retryAfter !== null) {
      return tooManyAttempts(retryAfter);
    }

    const user = await resetPassword(parsed.data.token, parsed.data.password);
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          message: "This link has expired or was already used",
        },
        { status: 400 },
      );
    }

    after(() => sendPasswordChangedEmail(user.email, user.username));

    return NextResponse.json({
      success: true,
      message: "Password changed, please log in",
    });
  } catch (err) {
    console.error(
      "Error resetting password:",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { success: false, message: "Error resetting password" },
      { status: 500 },
    );
  }
}
