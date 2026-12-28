import { getServerSession } from "next-auth/next";
import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import UserModel from "@/model/User";
import { replySchema } from "@/schemas/replySchema";
import { authOptions } from "../../auth/[...nextauth]/options";

type Context = { params: Promise<{ messageid: string }> };

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

/** Publishes a reply, or edits it if the message already has one. */
export async function PUT(request: Request, { params }: Context) {
  try {
    const { messageid } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    const parsed = replySchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return failure(parsed.error.issues[0].message, 400);
    }
    if (!isValidObjectId(messageid)) {
      return failure("Message not found", 404);
    }

    await dbConnect();
    const { email } = session.user;
    const owner = await UserModel.findOne(
      { email, "messages._id": messageid },
      { "messages.$": 1 },
    );
    if (!owner) {
      return failure("Message not found", 404);
    }

    const [message] = owner.messages;
    // The rules are repeated in the filter so they hold at the time of writing.
    const { matchedCount } = await UserModel.updateOne(
      {
        email,
        messages: {
          $elemMatch: {
            _id: messageid,
            canPublish: true,
            isFiltered: { $ne: true },
          },
        },
      },
      {
        $set: {
          "messages.$.reply": parsed.data.reply,
          // An edit keeps the date of the first reply.
          "messages.$.repliedAt": message.repliedAt ?? new Date(),
        },
      },
    );
    if (matchedCount === 0) {
      return failure("This message can't be answered publicly", 409);
    }

    return NextResponse.json(
      {
        success: true,
        message: message.reply ? "Reply updated" : "Reply published",
      },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error saving reply:", err);
    return failure("Error saving reply", 500);
  }
}

/** Takes the reply, and with it the message, off the public profile. */
export async function DELETE(_request: Request, { params }: Context) {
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
    const { matchedCount } = await UserModel.updateOne(
      { email: session.user.email, "messages._id": messageid },
      { $unset: { "messages.$.reply": "", "messages.$.repliedAt": "" } },
    );
    if (matchedCount === 0) {
      return failure("Message not found", 404);
    }
    return NextResponse.json(
      { success: true, message: "Reply removed from your profile" },
      { status: 200 },
    );
  } catch (err) {
    console.error("Error removing reply:", err);
    return failure("Error removing reply", 500);
  }
}
