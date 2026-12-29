import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import MessageModel from "@/model/Message";
import UserModel from "@/model/User";
import { readMessagesSchema } from "@/schemas/messageActionSchema";
import { authOptions } from "../auth/[...nextauth]/options";

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

/** Marks messages as read. Ids that aren't the user's own are ignored. */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    const parsed = readMessagesSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return failure("Invalid message ids", 400);
    }

    await dbConnect();
    const owner = await UserModel.exists({ email: session.user.email });
    if (!owner) {
      return failure("User not found", 404);
    }
    await MessageModel.updateMany(
      { _id: { $in: parsed.data.ids }, recipientId: owner._id },
      { $unset: { isUnread: "" } },
    );
    return NextResponse.json(
      { success: true, message: "Messages marked as read" },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error marking messages as read:", err);
    return failure("Error marking messages as read", 500);
  }
}
