import mongoose, { Schema, Types } from "mongoose";
import { REPORT_REASONS, type ReportReason } from "@/schemas/reportSchema";

/**
 * Copy of a reported message. The sender's code is left out on purpose:
 * reports are kept, while sender codes must be gone after 30 days.
 */
export interface Report {
  _id: Types.ObjectId; // the message's id, so a message is reported only once
  recipientId: Types.ObjectId;
  recipientUsername: string;
  reason: ReportReason;
  content: string;
  sentAt: Date;
  reportedAt: Date;
}

const reportSchema = new Schema<Report>({
  _id: { type: Schema.Types.ObjectId, required: true },
  recipientId: { type: Schema.Types.ObjectId, required: true },
  recipientUsername: { type: String, required: true },
  reason: { type: String, required: true, enum: Object.keys(REPORT_REASONS) },
  content: { type: String, required: true },
  sentAt: { type: Date, required: true },
  reportedAt: { type: Date, required: true },
});

const ReportModel =
  (mongoose.models.Reports as mongoose.Model<Report>) ||
  mongoose.model<Report>("Reports", reportSchema);

export default ReportModel;
