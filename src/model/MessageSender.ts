import mongoose, { Schema, Types } from "mongoose";

/** Sender code for a message, kept apart so MongoDB can expire it on its own. */
export interface MessageSender {
  _id: Types.ObjectId; // the message's id
  recipientId: Types.ObjectId;
  senderHash: string;
  expiresAt: Date;
}

const messageSenderSchema = new Schema<MessageSender>({
  _id: { type: Schema.Types.ObjectId, required: true },
  recipientId: { type: Schema.Types.ObjectId, required: true },
  senderHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

const MessageSenderModel =
  (mongoose.models.MessageSenders as mongoose.Model<MessageSender>) ||
  mongoose.model<MessageSender>("MessageSenders", messageSenderSchema);

export default MessageSenderModel;
