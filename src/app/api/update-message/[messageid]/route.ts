import { getServerSession } from "next-auth/next";
import { isValidObjectId } from "mongoose";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/dbconnect";
import MessageModel from "@/model/Message";
import UserModel from "@/model/User";
import { updateMessageSchema } from "@/schemas/messageActionSchema";
import { authOptions } from "../../auth/[...nextauth]/options";

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

/** Adds or removes a favourite, or moves a filtered message to the inbox. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ messageid: string }> },
) {
  try {
    const { messageid } = await params;
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return failure("Not authenticated", 401);
    }
    const parsed = updateMessageSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return failure("Invalid change", 400);
    }
    if (!isValidObjectId(messageid)) {
      return failure("Message not found", 404);
    }

    await dbConnect();
    const owner = await UserModel.exists({ email: session.user.email });
    if (!owner) {
      return failure("User not found", 404);
    }

    let update;
    let message;
    if ("moveToInbox" in parsed.data) {
      update = { $unset: { isFiltered: "" } };
      message = "Moved to your inbox";
    } else if (parsed.data.isFavourite) {
      update = { $set: { isFavourite: true } };
      message = "Added to favourites";
    } else {
      update = { $unset: { isFavourite: "" } };
      message = "Removed from favourites";
    }

    const { matchedCount } = await MessageModel.updateOne(
      { _id: messageid, recipientId: owner._id },
      update,
    );
    if (matchedCount === 0) {
      return failure("Message not found", 404);
    }
    return NextResponse.json({ success: true, message }, { status: 200 });
  } catch (err) {
    console.error("Error updating message:", err);
    return failure("Error updating message", 500);
  }
}
