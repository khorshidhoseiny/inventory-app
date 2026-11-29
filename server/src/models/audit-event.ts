import mongoose, { Schema } from "mongoose";

const auditEventSchema = new Schema(
	{
		type: { type: String, required: true },
		actorUserId: { type: Schema.Types.ObjectId, ref: "User" },
		subjectUserId: { type: Schema.Types.ObjectId, ref: "User" },
		metadata: { type: Schema.Types.Mixed, default: {} },
	},
	{ timestamps: { createdAt: true, updatedAt: false } },
);

auditEventSchema.index({ subjectUserId: 1, createdAt: -1 });

export const AuditEvent =
	mongoose.models.AuditEvent ?? mongoose.model("AuditEvent", auditEventSchema);
