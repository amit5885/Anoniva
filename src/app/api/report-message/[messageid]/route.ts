import { getServerSession } from "next-auth/next";
import { isValidObjectId, Types } from "mongoose";
import { NextResponse } from "next/server";
import { sendReportEmail } from "@/helpers/sendReportEmail";
import dbConnect from "@/lib/dbconnect";
import { checkRateLimit, tooManyAttempts } from "@/lib/rateLimit";
import MessageModel from "@/model/Message";
import MessageSenderModel from "@/model/MessageSender";
import ReportModel, { type Report } from "@/model/Report";
import UserModel from "@/model/User";
import { reportSchema } from "@/schemas/reportSchema";
import { authOptions } from "../../auth/[...nextauth]/options";

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ messageid: string }> },
) {
  try {
    const { messageid } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    const parsed = reportSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return failure("Please choose a reason", 400);
    }
    if (!isValidObjectId(messageid)) {
      return failure("Message not found", 404);
    }

    await dbConnect();
    const user = await UserModel.findOne(
      { email: session.user.email },
      { username: 1 },
    );
    const message =
      user &&
      (await MessageModel.findOne({ _id: messageid, recipientId: user._id }));
    if (!message) {
      return failure("Message not found", 404);
    }

    const retryAfter = await checkRateLimit("reportMessage", String(user._id));
    if (retryAfter !== null) {
      return tooManyAttempts(retryAfter);
    }

    const report: Report = {
      _id: new Types.ObjectId(messageid),
      recipientId: user._id as Types.ObjectId,
      recipientUsername: user.username,
      reason: parsed.data.reason,
      content: message.content,
      sentAt: message.createdAt,
      reportedAt: new Date(),
    };
    const { upsertedCount } = await ReportModel.updateOne(
      { _id: report._id },
      { $setOnInsert: report },
      { upsert: true },
    );
    if (upsertedCount === 1) {
      await sendReportEmail(report);
    }

    // Removed last, so a failure above never loses the message.
    await MessageModel.deleteOne({ _id: messageid, recipientId: user._id });
    await MessageSenderModel.deleteOne({ _id: messageid });

    return NextResponse.json(
      { success: true, message: "Message reported and removed" },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof Error) {
      console.error("Error reporting message:", err.message);
    }
    return failure("Error reporting message", 500);
  }
}
