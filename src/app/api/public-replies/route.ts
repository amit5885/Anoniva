import { NextResponse } from "next/server";
import { z } from "zod";
import dbConnect from "@/lib/dbconnect";
import { findProfile, getPublicReplies } from "@/lib/publicReplies";

const querySchema = z.object({
  username: z.string().min(1),
  before: z.iso.datetime().optional(),
});

function failure(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      return failure("Invalid query parameters", 400);
    }
    const { username, before } = parsed.data;

    await dbConnect();
    const profile = await findProfile(username);
    if (!profile) {
      return failure("User not found", 404);
    }
    const page = await getPublicReplies(
      profile._id,
      before ? new Date(before) : undefined,
    );
    return NextResponse.json({ success: true, ...page }, { status: 200 });
  } catch (err) {
    console.error("Error getting public replies:", err);
    return failure("Failed to load replies", 500);
  }
}
