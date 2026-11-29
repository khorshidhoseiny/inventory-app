import mongoose, { Schema } from "mongoose";

const emailDeliveryJobSchema = new Schema(
	{
		kind: { type: String, enum: ["EMAIL_VERIFICATION"], required: true },
		userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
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
	},
	{ timestamps: true },
);

emailDeliveryJobSchema.index({ status: 1, nextAttemptAt: 1 });

export const EmailDeliveryJob =
	mongoose.models.EmailDeliveryJob ?? mongoose.model("EmailDeliveryJob", emailDeliveryJobSchema);
