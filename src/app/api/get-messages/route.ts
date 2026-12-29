import { getServerSession } from "next-auth/next";
import dbConnect from "@/lib/dbconnect";
import MessageModel from "@/model/Message";
import UserModel from "@/model/User";
import { NextResponse } from "next/server";
import { authOptions } from "../auth/[...nextauth]/options";

export async function GET() {
  try {
    await dbConnect();
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { success: false, message: "Not authenticated" },
        { status: 401 },
      );
    }

    const user = await UserModel.exists({ email: session.user.email });
    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 },
      );
    }

    const messages = await MessageModel.find(
      { recipientId: user._id },
      { recipientId: 0 },
    )
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, messages }, { status: 200 });
  } catch (err) {
    if (err instanceof Error) {
      return NextResponse.json(
        { success: false, message: "Failed to get messages: " + err.message },
        { status: 500 },
      );
    }
  }
}
