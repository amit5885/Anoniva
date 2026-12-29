import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { Types } from "mongoose";
import BlockModel from "@/model/Block";
import MessageModel from "@/model/Message";
import MessageSenderModel from "@/model/MessageSender";
import { isAbusive } from "@/lib/messageFilter";
import { getSenderHash, SENDER_LIFETIME_MS } from "@/lib/sender";
import { after, NextResponse } from "next/server";
import { sendMessageAlert } from "@/helpers/sendMessageAlert";
import { sendMessageSchema } from "@/schemas/messageSchema";
import { checkRateLimit, getClientIp, tooManyAttempts } from "@/lib/rateLimit";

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

    const ip = getClientIp(request);
    const retryAfter = await checkRateLimit("sendMessage", ip);
    if (retryAfter !== null) {
      return tooManyAttempts(retryAfter);
    }

    const user = await UserModel.findOne(
      { username },
      { isAcceptingMessages: 1, filterMessages: 1 },
    );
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

    const sent = () =>
      NextResponse.json(
        { success: true, message: "Message sent successfully" },
        { status: 200 },
      );

    const now = new Date();
    const messageId = new Types.ObjectId();
    const senderHash = getSenderHash(ip, String(user._id));
    if (senderHash) {
      const blocked = await BlockModel.exists({
        recipientId: user._id,
        senderHash,
        expiresAt: { $gt: now },
      });
      if (blocked) {
        // Same reply as a delivered message, so the sender isn't told.
        return sent();
      }
      // Saved before the message, so no delivered message lacks its code.
      await MessageSenderModel.create({
        _id: messageId,
        recipientId: user._id,
        senderHash,
        expiresAt: new Date(now.getTime() + SENDER_LIFETIME_MS),
      });
    }

    const isFiltered = user.filterMessages && isAbusive(content);
    await MessageModel.create({
      _id: messageId,
      recipientId: user._id,
      content,
      createdAt: now,
      canPublish: true,
      isUnread: true,
      ...(isFiltered && { isFiltered: true }),
    });

    if (!isFiltered) {
      after(() => sendMessageAlert(user._id as Types.ObjectId));
    }
    return sent();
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
