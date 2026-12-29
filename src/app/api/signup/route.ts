import { randomInt } from "node:crypto";
import { mongo } from "mongoose";
import dbConnect from "@/lib/dbconnect";
import MessageModel from "@/model/Message";
import UserModel from "@/model/User";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { signupSchema } from "@/schemas/signupSchema";
import { sendVerificationEmail } from "@/helpers/sendVerificationEmail";
import { checkRateLimit, getClientIp, tooManyAttempts } from "@/lib/rateLimit";

const CODE_LIFETIME_MS = 15 * 60_000;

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

    const now = new Date();
    const usernameHolder = await UserModel.findOne({ username });
    const heldByOther = usernameHolder && usernameHolder.email !== email;

    if (heldByOther && usernameHolder.isVerified) {
      return badRequest("User already exists");
    }
    if (heldByOther && usernameHolder.verifyCodeExpiry > now) {
      return badRequest(
        "Username is reserved by an unfinished signup, please try again in 15 minutes",
      );
    }

    const existingUserByEmail = await UserModel.findOne({ email });
    if (existingUserByEmail?.isVerified) {
      return badRequest("User already exists");
    }

    if (heldByOther) {
      // Release a name held by a signup that was never finished. The filter is
      // repeated so an account that has changed since the check is kept.
      const { deletedCount } = await UserModel.deleteOne({
        _id: usernameHolder._id,
        isVerified: false,
        verifyCodeExpiry: { $lte: now },
      });
      if (deletedCount === 1) {
        await MessageModel.deleteMany({ recipientId: usernameHolder._id });
      }
    }

    const verifyCode = randomInt(100000, 1000000).toString();
    const pendingSignup = {
      username,
      password: await bcrypt.hash(password, 10),
      verifyCode,
      verifyCodeExpiry: new Date(now.getTime() + CODE_LIFETIME_MS),
    };

    if (existingUserByEmail) {
      existingUserByEmail.set(pendingSignup);
      await existingUserByEmail.save();
    } else {
      await UserModel.create({
        ...pendingSignup,
        email,
        isVerified: false,
        isAcceptingMessages: true,
      });
    }

    //Send verification email
    const emailResponse = await sendVerificationEmail(
      email,
      username,
      verifyCode,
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
