import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { filterMessageSchema } from "@/schemas/filterMessageSchema";
import { authOptions } from "../auth/[...nextauth]/options";

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    await dbConnect();
    const user = await UserModel.findOne(
      { email: session.user.email },
      { filterMessages: 1 },
    );
    if (!user) {
      return failure("User not found", 404);
    }
    return NextResponse.json(
      { success: true, filterMessages: user.filterMessages },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error reading filter setting:", err);
    return failure("Failed to get filter setting", 500);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    const parsed = filterMessageSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return failure("Invalid filter setting", 400);
    }
    await dbConnect();
    const { filterMessages } = parsed.data;
    const { matchedCount } = await UserModel.updateOne(
      { email: session.user.email },
      { $set: { filterMessages } },
    );
    if (matchedCount === 0) {
      return failure("User not found", 404);
    }
    return NextResponse.json(
      {
        success: true,
        message: `Message filter turned ${filterMessages ? "on" : "off"}`,
      },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error updating filter setting:", err);
    return failure("Failed to update filter setting", 500);
  }
}
