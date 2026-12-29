import mongoose, { Schema, Types } from "mongoose";

export interface Message {
  _id: Types.ObjectId;
  recipientId: Types.ObjectId;
  content: string;
  createdAt: Date;
  isUnread?: boolean;
  isFavourite?: boolean;
  isFiltered?: boolean;
  canPublish?: boolean;
  reply?: string;
  repliedAt?: Date;
}

const messageSchema = new Schema<Message>(
  {
    recipientId: { type: Schema.Types.ObjectId, required: true },
    content: { type: String, required: true },
    createdAt: { type: Date, required: true, default: Date.now },
    // Removed once the message has been shown.
    isUnread: { type: Boolean },
    isFavourite: { type: Boolean },
    // Set only on messages the filter caught.
    isFiltered: { type: Boolean },
    // Set on messages whose sender was told they may be shown publicly. Older
    // messages don't have it and must stay private.
    canPublish: { type: Boolean },
    // A message is public only while it has a reply.
    reply: { type: String },
    repliedAt: { type: Date },
  },
  { versionKey: false },
);
messageSchema.index({ recipientId: 1, createdAt: -1, _id: -1 });
messageSchema.index(
  { recipientId: 1, repliedAt: -1 },
  { partialFilterExpression: { repliedAt: { $exists: true } } },
);

const MessageModel =
  (mongoose.models.Messages as mongoose.Model<Message>) ||
  mongoose.model<Message>("Messages", messageSchema);

export default MessageModel;
