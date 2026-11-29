import mongoose, { Schema } from "mongoose";

const emailVerificationTokenSchema = new Schema(
	{
		userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
		tokenHash: { type: String, required: true, unique: true },
		expiresAt: { type: Date, required: true },
		usedAt: { type: Date },
		cleanupAt: { type: Date, required: true },
	},
	{ timestamps: true },
);

emailVerificationTokenSchema.index({ userId: 1, usedAt: 1 });
emailVerificationTokenSchema.index({ cleanupAt: 1 }, { expireAfterSeconds: 0 });

export const EmailVerificationToken =
	mongoose.models.EmailVerificationToken ??
	mongoose.model("EmailVerificationToken", emailVerificationTokenSchema);
