import mongoose, { Schema } from "mongoose";

const verificationRateLimitSchema = new Schema({
	key: { type: String, required: true },
	windowStartedAt: { type: Date, required: true },
	count: { type: Number, required: true, default: 0 },
	cleanupAt: { type: Date, required: true },
});

verificationRateLimitSchema.index(
	{ key: 1, windowStartedAt: 1 },
	{ unique: true },
);
verificationRateLimitSchema.index({ cleanupAt: 1 }, { expireAfterSeconds: 0 });

export const VerificationRateLimit =
	mongoose.models.VerificationRateLimit ??
	mongoose.model("VerificationRateLimit", verificationRateLimitSchema);
