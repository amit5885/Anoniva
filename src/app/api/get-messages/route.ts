import { getServerSession } from "next-auth/next";
import { type QueryFilter, Types } from "mongoose";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import MessageModel, { type Message } from "@/model/Message";
import UserModel from "@/model/User";
import { messageListSchema, type MessageView } from "@/schemas/messageListSchema";
import { authOptions } from "../auth/[...nextauth]/options";

const PAGE_SIZE = 20;

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

function searchFilter(text: string): QueryFilter<Message> {
  if (!text) {
    return {};
  }
  // Escaped, so the text is matched as typed and can't act as a pattern.
  const $regex = text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  const match = { $regex, $options: "i" };
  return { $or: [{ content: match }, { reply: match }] };
}

function olderThan(cursor?: string): QueryFilter<Message> {
  if (!cursor) {
    return {};
  }
  const [time, id] = cursor.split("_");
  const createdAt = new Date(Number(time));
  return {
    $and: [
      {
        $or: [
          { createdAt: { $lt: createdAt } },
          { createdAt, _id: { $lt: new Types.ObjectId(id) } },
        ],
      },
    ],
  };
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    const { searchParams } = new URL(request.url);
    const parsed = messageListSchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      return failure("Invalid query parameters", 400);
    }
    const { view, q, cursor } = parsed.data;

    await dbConnect();
    const user = await UserModel.exists({ email: session.user.email });
    if (!user) {
      return failure("User not found", 404);
    }

    const inView = (name: MessageView): QueryFilter<Message> => ({
      recipientId: user._id,
      isFiltered: name === "filtered" ? true : { $ne: true },
      ...searchFilter(q),
    });
    const [rows, inbox, filtered] = await Promise.all([
      MessageModel.find(
        { ...inView(view), ...olderThan(cursor) },
        { recipientId: 0 },
      )
        .sort({ createdAt: -1, _id: -1 })
        // One extra row tells us whether there is another page.
        .limit(PAGE_SIZE + 1)
        .lean(),
      MessageModel.countDocuments(inView("inbox")),
      MessageModel.countDocuments(inView("filtered")),
    ]);

    const messages = rows.slice(0, PAGE_SIZE);
    const last = messages[messages.length - 1];
    return NextResponse.json(
      {
        success: true,
        messages,
        nextCursor:
          rows.length > PAGE_SIZE
            ? `${last.createdAt.getTime()}_${last._id}`
            : null,
        counts: { inbox, filtered },
      },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error getting messages:", err);
    return failure("Failed to get messages", 500);
  }
}
