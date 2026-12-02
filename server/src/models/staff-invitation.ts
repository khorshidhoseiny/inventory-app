import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const invitationSchema = new Schema({
	name: { type: String, required: true, maxlength: 100 },
	email: { type: String, required: true, maxlength: 254 },
	locale: { type: String, enum: ["en", "fa"], required: true },
	createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
	tokenHash: { type: String, required: true, select: false },
	expiresAt: { type: Date, required: true },
	revokedAt: Date,
	acceptedAt: Date,
	acceptedUserId: { type: Schema.Types.ObjectId, ref: "User" },
	jobId: { type: Schema.Types.ObjectId, required: true, ref: "EmailDeliveryJob" },
}, { timestamps: true });
invitationSchema.index({ tokenHash: 1 }, { unique: true });
invitationSchema.index({ email: 1, createdAt: -1 });
invitationSchema.index({ createdAt: -1, _id: -1 });
export type StaffInvitationRecord = InferSchemaType<typeof invitationSchema>;
export const StaffInvitation = (mongoose.models.StaffInvitation as Model<StaffInvitationRecord> | undefined) ?? mongoose.model("StaffInvitation", invitationSchema);
