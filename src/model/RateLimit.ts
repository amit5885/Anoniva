import mongoose, { Schema } from "mongoose";

export interface RateLimit {
  _id: string;
  count: number;
  expiresAt: Date;
}

const rateLimitSchema = new Schema<RateLimit>({
  _id: { type: String, required: true },
  count: { type: Number, required: true, default: 0 },
  // TTL index: MongoDB deletes the document once expiresAt has passed.
  expiresAt: { type: Date, required: true, expires: 0 },
});

const RateLimitModel =
  (mongoose.models.RateLimits as mongoose.Model<RateLimit>) ||
  mongoose.model<RateLimit>("RateLimits", rateLimitSchema);

export default RateLimitModel;
