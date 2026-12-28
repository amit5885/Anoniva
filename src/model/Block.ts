import mongoose, { Schema, Types } from "mongoose";

export interface Block {
  recipientId: Types.ObjectId;
  senderHash: string;
  expiresAt: Date;
}

const blockSchema = new Schema<Block>({
  recipientId: { type: Schema.Types.ObjectId, required: true },
  senderHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
blockSchema.index({ recipientId: 1, senderHash: 1 }, { unique: true });

const BlockModel =
  (mongoose.models.Blocks as mongoose.Model<Block>) ||
  mongoose.model<Block>("Blocks", blockSchema);

export default BlockModel;
