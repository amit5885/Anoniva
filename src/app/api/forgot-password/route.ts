import { after, NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import { sendResetLink } from "@/lib/passwordReset";
import { checkRateLimit, getClientIp, tooManyAttempts } from "@/lib/rateLimit";
import { forgotPasswordSchema } from "@/schemas/passwordResetSchema";

export async function POST(request: Request) {
  try {
    await dbConnect();
    const parsed = forgotPasswordSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 },
      );
    }
    const { email } = parsed.data;

    const retryAfter =
      (await checkRateLimit("forgotPasswordPerIp", getClientIp(request))) ??
      (await checkRateLimit("forgotPasswordPerEmail", email.toLowerCase()));
    if (retryAfter !== null) {
      return tooManyAttempts(retryAfter);
    }

    // Done after the response, so neither the answer nor its speed shows
    // whether the address has an account.
    after(async () => {
      try {
        await sendResetLink(email);
      } catch (err) {
        console.error(
          "Error creating a reset link:",
          err instanceof Error ? err.message : err,
        );
      }
    });

    return NextResponse.json({
      success: true,
      message: "If that email has an account, we've sent a link",
    });
  } catch (err) {
    console.error(
      "Error requesting a password reset:",
      err instanceof Error ? err.message : err,
    );
    return NextResponse.json(
      { success: false, message: "Error requesting a password reset" },
      { status: 500 },
    );
  }
}
