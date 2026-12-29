import { mongo } from "mongoose";
import { claimUsername, saveSignup } from "@/lib/accounts";
import dbConnect from "@/lib/dbconnect";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { signupSchema } from "@/schemas/signupSchema";
import { sendVerificationEmail } from "@/helpers/sendVerificationEmail";
import { checkRateLimit, getClientIp, tooManyAttempts } from "@/lib/rateLimit";
import { createVerifyCode } from "@/lib/verifyCode";

function badRequest(message: string) {
  return NextResponse.json({ success: false, message }, { status: 400 });
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const parsed = signupSchema.safeParse(await request.json());
    if (!parsed.success) {
      return badRequest(parsed.error.issues[0].message);
    }
    const { username, email, password } = parsed.data;

    const retryAfter =
      (await checkRateLimit("signupPerIp", getClientIp(request))) ??
      (await checkRateLimit("signupPerEmail", email.toLowerCase()));
    if (retryAfter !== null) {
      return tooManyAttempts(retryAfter);
    }

    const problem = await claimUsername(username, email);
    if (problem) {
      return badRequest(problem);
    }

    const code = createVerifyCode();
    await saveSignup(email, {
      username,
      password: await bcrypt.hash(password, 10),
      ...code,
      isVerified: false,
    });

    //Send verification email
    const emailResponse = await sendVerificationEmail(
      email,
      username,
      code.verifyCode,
    );

    if (!emailResponse.success) {
      return NextResponse.json(
        { success: false, message: emailResponse.message },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "User registered successfully, please verify your email",
      },
      { status: 201 },
    );
  } catch (err) {
    // The unique index caught two signups racing for the same name or email.
    if (err instanceof mongo.MongoServerError && err.code === 11000) {
      return badRequest("User already exists");
    }
    if (err instanceof Error) {
      console.log(err.message);
    }
    return Response.json(
      { success: false, message: "Error registering user" },
      { status: 500 },
    );
  }
}
