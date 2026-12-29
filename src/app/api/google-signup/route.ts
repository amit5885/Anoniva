import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { mongo } from "mongoose";
import { NextResponse } from "next/server";
import { claimUsername, saveSignup } from "@/lib/accounts";
import dbConnect from "@/lib/dbconnect";
import { readGoogleSignupToken } from "@/lib/googleSignup";
import { checkRateLimit, getClientIp, tooManyAttempts } from "@/lib/rateLimit";
import { createVerifyCode } from "@/lib/verifyCode";
import { googleSignupSchema } from "@/schemas/signupSchema";

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

/** Creates the account of someone who logged in with Google for the first time. */
export async function POST(request: Request) {
  try {
    await dbConnect();
    const parsed = googleSignupSchema.safeParse(await request.json());
    if (!parsed.success) {
      return failure(parsed.error.issues[0].message, 400);
    }
    const { username, token } = parsed.data;

    const retryAfter = await checkRateLimit(
      "signupPerIp",
      getClientIp(request),
    );
    if (retryAfter !== null) {
      return tooManyAttempts(retryAfter);
    }

    const email = await readGoogleSignupToken(token);
    if (!email) {
      return failure("This took too long, please log in with Google again", 400);
    }

    const problem = await claimUsername(username, email);
    if (problem) {
      return failure(problem, 400);
    }

    await saveSignup(email, {
      username,
      // Nobody knows this password. "Forgot password?" can set a real one. It
      // also replaces the password of an unfinished signup, which may have
      // been made by someone who doesn't own this email.
      password: await bcrypt.hash(randomBytes(32).toString("base64url"), 10),
      ...createVerifyCode(),
      isVerified: true,
    });
    return NextResponse.json(
      { success: true, message: "Your page is ready" },
      { status: 201 },
    );
  } catch (err) {
    // The unique index caught two signups racing for the same name or email.
    if (err instanceof mongo.MongoServerError && err.code === 11000) {
      return failure("User already exists", 400);
    }
    console.error(
      "Error creating an account from Google:",
      err instanceof Error ? err.message : err,
    );
    return failure("Error registering user", 500);
  }
}
