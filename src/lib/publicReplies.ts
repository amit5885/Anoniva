import type { Types } from "mongoose";
import UserModel from "@/model/User";

const PAGE_SIZE = 10;

/**
 * What visitors may see. Message ids are left out on purpose: they contain the
 * time a message was sent, which could hint at who sent it.
 */
export interface PublicReply {
  content: string;
  reply: string;
  repliedAt: string;
}

export interface PublicReplyPage {
  replies: PublicReply[];
  hasMore: boolean;
}

/** Newest first. Pass the last repliedAt as `before` to get the next page. */
export async function getPublicReplies(
  userId: Types.ObjectId,
  before?: Date,
): Promise<PublicReplyPage> {
  const rows = await UserModel.aggregate<{
    content: string;
    reply: string;
    repliedAt: Date;
  }>([
    { $match: { _id: userId } },
    { $unwind: "$messages" },
    { $replaceRoot: { newRoot: "$messages" } },
    {
      $match: {
        reply: { $type: "string" },
        canPublish: true,
        isFiltered: { $ne: true },
        repliedAt: before ? { $lt: before } : { $type: "date" },
      },
    },
    { $sort: { repliedAt: -1 } },
    // One extra row tells us whether there is another page.
    { $limit: PAGE_SIZE + 1 },
    { $project: { _id: 0, content: 1, reply: 1, repliedAt: 1 } },
  ]);

  return {
    replies: rows.slice(0, PAGE_SIZE).map((row) => ({
      ...row,
      repliedAt: row.repliedAt.toISOString(),
    })),
    hasMore: rows.length > PAGE_SIZE,
  };
}

/** Finds an account that has a public profile. */
export async function findProfile(username: string) {
  return UserModel.findOne(
    { username, isVerified: true },
    { username: 1 },
  ).lean();
}
