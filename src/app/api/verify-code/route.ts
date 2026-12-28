import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { NextResponse } from "next/server";
import { verifyRequestSchema } from "@/schemas/verifySchema";
import { checkRateLimit } from "@/lib/rateLimit";

export async function POST(request: Request) {
  try {
    await dbConnect();
    const parsed = verifyRequestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 },
      );
    }
    const decodedUsername = decodeURIComponent(parsed.data.username);
    const decodedVerifyCode = decodeURIComponent(parsed.data.code);

    // Limited per account, not per IP, so changing IP doesn't allow more guesses.
    const retryAfter = await checkRateLimit("verifyCode", decodedUsername);
    if (retryAfter !== null) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many attempts, please try again later",
        },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const user = await UserModel.findOne({ username: decodedUsername });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    if (user.isVerified) {
      return NextResponse.json(
        { success: false, message: "User already verified" },
        { status: 400 }
      );
    }

    // from database to check the code is valid or not
    const isValidCode = user.verifyCode === decodedVerifyCode;
    const isCodeNotExpired = new Date(user.verifyCodeExpiry) > new Date();

    if (isValidCode && isCodeNotExpired) {
      user.isVerified = true;
      await user.save();
      return NextResponse.json(
        { success: true, message: "User verified successfully" },
        { status: 200 }
      );
    } else if (!isCodeNotExpired) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Verification code has expired, please signup again to get a new code",
        },
        { status: 400 }
      );
    } else {
      return NextResponse.json(
        { success: false, message: "Invalid verification code" },
        { status: 400 }
      );
    }
  } catch (err) {
    if (err instanceof Error) {
      console.log("Error verifying user", err.message);
    }
    return NextResponse.json(
      { success: false, message: "Error verifying user" },
      { status: 500 }
    );
  }
}
