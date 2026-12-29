import { getServerSession } from "next-auth/next";
import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import { SENDER_LIFETIME_MS } from "@/lib/sender";
import BlockModel from "@/model/Block";
import MessageModel from "@/model/Message";
import MessageSenderModel from "@/model/MessageSender";
import UserModel from "@/model/User";
import { authOptions } from "../../auth/[...nextauth]/options";

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ messageid: string }> },
) {
  try {
    const { messageid } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    if (!isValidObjectId(messageid)) {
      return failure("Message not found", 404);
    }

    await dbConnect();
    const owner = await UserModel.exists({ email: session.user.email });
    if (
      !owner ||
      !(await MessageModel.exists({ _id: messageid, recipientId: owner._id }))
    ) {
      return failure("Message not found", 404);
    }

    const now = Date.now();
    // MongoDB removes expired documents with a delay, so check the date too.
    const sender = await MessageSenderModel.findOne({
      _id: messageid,
      recipientId: owner._id,
      expiresAt: { $gt: new Date(now) },
    });
    if (!sender) {
      return failure("This sender can no longer be identified", 409);
    }

    await BlockModel.updateOne(
      { recipientId: owner._id, senderHash: sender.senderHash },
      { $set: { expiresAt: new Date(now + SENDER_LIFETIME_MS) } },
      { upsert: true },
    );
    return NextResponse.json(
      { success: true, message: "Sender blocked for 30 days" },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof Error) {
      console.error("Error blocking sender:", err.message);
    }
    return failure("Error blocking sender", 500);
  }
}
