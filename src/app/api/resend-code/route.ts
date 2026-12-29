import { NextResponse } from "next/server";
import { sendVerificationEmail } from "@/helpers/sendVerificationEmail";
import dbConnect from "@/lib/dbconnect";
import { checkRateLimit, getClientIp, tooManyAttempts } from "@/lib/rateLimit";
import { createVerifyCode, resendCutoff } from "@/lib/verifyCode";
import UserModel from "@/model/User";
import { resendCodeSchema } from "@/schemas/verifySchema";

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

function pleaseWait(seconds: number) {
  return NextResponse.json(
    {
      success: false,
      message: `Please wait ${seconds} seconds before asking for a new code`,
    },
    { status: 429, headers: { "Retry-After": String(seconds) } },
  );
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const parsed = resendCodeSchema.safeParse(await request.json());
    if (!parsed.success) {
      return failure(parsed.error.issues[0].message, 400);
    }

    const ipRetryAfter = await checkRateLimit(
      "resendCodePerIp",
      getClientIp(request),
    );
    if (ipRetryAfter !== null) {
      return tooManyAttempts(ipRetryAfter);
    }

    const user = await UserModel.findOne({ username: parsed.data.username });
    if (!user) {
      return failure("User not found", 404);
    }
    if (user.isVerified) {
      return failure("User already verified", 400);
    }

    const cutoff = resendCutoff();
    const waitMs = user.verifyCodeExpiry.getTime() - cutoff.getTime();
    if (waitMs > 0) {
      return pleaseWait(Math.ceil(waitMs / 1000));
    }

    // Shared with signup, which sends the same email.
    const emailRetryAfter = await checkRateLimit(
      "signupPerEmail",
      user.email.toLowerCase(),
    );
    if (emailRetryAfter !== null) {
      return tooManyAttempts(emailRetryAfter);
    }

    // The checks are repeated here, so two requests at once send one email.
    const code = createVerifyCode();
    const updated = await UserModel.findOneAndUpdate(
      {
        _id: user._id,
        isVerified: false,
        verifyCodeExpiry: { $lte: cutoff },
      },
      code,
    );
    if (!updated) {
      return pleaseWait(60);
    }

    const email = await sendVerificationEmail(
      updated.email,
      updated.username,
      code.verifyCode,
    );
    if (!email.success) {
      return failure(email.message, 500);
    }

    return NextResponse.json({ success: true, message: "New code sent" });
  } catch (err) {
    console.error(
      "Error sending a new code:",
      err instanceof Error ? err.message : err,
    );
    return failure("Error sending a new code", 500);
  }
}
