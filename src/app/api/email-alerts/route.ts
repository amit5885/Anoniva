import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { emailAlertsSchema } from "@/schemas/emailAlertsSchema";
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
      { emailAlerts: 1 },
    );
    if (!user) {
      return failure("User not found", 404);
    }
    return NextResponse.json(
      { success: true, emailAlerts: user.emailAlerts === true },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error reading email alert setting:", err);
    return failure("Failed to get email alert setting", 500);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    const parsed = emailAlertsSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return failure("Invalid email alert setting", 400);
    }
    await dbConnect();
    const { emailAlerts } = parsed.data;
    const { matchedCount } = await UserModel.updateOne(
      { email: session.user.email },
      { $set: { emailAlerts } },
    );
    if (matchedCount === 0) {
      return failure("User not found", 404);
    }
    return NextResponse.json(
      {
        success: true,
        message: `Email alerts turned ${emailAlerts ? "on" : "off"}`,
      },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error updating email alert setting:", err);
    return failure("Failed to update email alert setting", 500);
  }
}
