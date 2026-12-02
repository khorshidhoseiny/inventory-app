import mongoose, { Schema } from "mongoose";

const emailDeliveryJobSchema = new Schema(
	{
		kind: { type: String, enum: ["EMAIL_VERIFICATION", "REVIEW_APPROVED", "REVIEW_REJECTED", "ACCOUNT_PROMOTED", "ACCOUNT_DEMOTED", "ACCOUNT_SUSPENDED", "ACCOUNT_REACTIVATED", "STAFF_INVITATION"], required: true },
		userId: { type: Schema.Types.ObjectId, ref: "User", required: function (this: { kind: string }) { return this.kind !== "STAFF_INVITATION"; } },
		invitationId: { type: Schema.Types.ObjectId, ref: "StaffInvitation", required: function (this: { kind: string }) { return this.kind === "STAFF_INVITATION"; } },
		recipient: { type: String, required: true },
		locale: { type: String, enum: ["en", "fa"], required: true },
		status: {
			type: String,
			enum: ["pending", "processing", "sent", "failed", "cancelled"],
			default: "pending",
			required: true,
		},
		attempts: { type: Number, default: 0, required: true },
		nextAttemptAt: { type: Date, required: true },
		lastErrorCode: { type: String },
		sentAt: { type: Date },
		claimId: { type: String },
	},
	{ timestamps: true },
);

emailDeliveryJobSchema.index({ status: 1, nextAttemptAt: 1 });

export const EmailDeliveryJob =
	mongoose.models.EmailDeliveryJob ?? mongoose.model("EmailDeliveryJob", emailDeliveryJobSchema);
