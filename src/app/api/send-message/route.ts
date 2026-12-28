import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { Message } from "@/model/User";
import { NextResponse } from "next/server";
import { sendMessageSchema } from "@/schemas/messageSchema";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(request: Request) {
  try {
    await dbConnect();
    const parsed = sendMessageSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0].message },
        { status: 400 },
      );
    }
    const { username, content } = parsed.data;

    const retryAfter = await checkRateLimit("sendMessage", getClientIp(request));
    if (retryAfter !== null) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many attempts, please try again later",
        },
        { status: 429, headers: { "Retry-After": String(retryAfter) } },
      );
    }

    const user = await UserModel.findOne({ username });
    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );
    }

    if (user.isAcceptingMessages === false) {
      return NextResponse.json(
        { success: false, message: "User is not accepting messages" },
        { status: 403 },
      );
    }

    const newMessage = {
      content,
      createdAt: new Date(),
    };
    user.messages.push(newMessage as Message);
    await user.save();

    return NextResponse.json(
      { success: true, message: "Message sent successfully" },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof Error) {
      console.error(err.message);
    }

    return NextResponse.json(
      { success: false, message: "Internal server error" },
      { status: 500 },
    );
  }
}
