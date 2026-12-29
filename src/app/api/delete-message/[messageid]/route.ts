import { getServerSession } from "next-auth/next";
import dbConnect from "@/lib/dbconnect";
import MessageModel from "@/model/Message";
import UserModel from "@/model/User";
import MessageSenderModel from "@/model/MessageSender";
import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { authOptions } from "../../auth/[...nextauth]/options";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ messageid: string }> },
) {
  const { messageid } = await params;
  const session = await getServerSession(authOptions);

  if (!session || !session?.user?.email) {
    return NextResponse.json(
      { success: false, message: "Not authenticated" },
      { status: 401 },
    );
  }

  try {
    await dbConnect();
    const dbUser = await UserModel.exists({ email: session.user.email });
    if (!dbUser) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );
    }

    const deleted =
      isValidObjectId(messageid) &&
      (await MessageModel.findOneAndDelete({
        _id: messageid,
        recipientId: dbUser._id,
      }));

    if (!deleted) {
      return NextResponse.json(
        { success: false, message: "Message not found" },
        { status: 404 },
      );
    }
    await MessageSenderModel.deleteOne({ _id: messageid });

    return NextResponse.json(
      { success: true, message: "Message deleted successfully" },
      { status: 200 },
    );
  } catch (err) {
    if (err instanceof Error) {
      console.error("Error deleting message:", err.message);
    }

    return NextResponse.json(
      { success: false, message: "Error deleting message" },
      { status: 500 },
    );
  }
}
