import mongoose, { Schema, type InferSchemaType } from "mongoose";

const userSchema = new Schema(
	{
		adminMutationVersion: { type: Number, default: 0, select: false },
		name: { type: String, required: true, minlength: 1, maxlength: 100 },
		email: { type: String, required: true, maxlength: 254 },
		passwordHash: { type: String, required: true, select: false },
		role: { type: String, enum: ["ADMIN", "STAFF"], required: true },
		status: {
			type: String,
			enum: ["pending", "active", "rejected", "suspended"],
			required: true,
		},
		preferredLanguage: { type: String, enum: ["en", "fa"], required: true },
		emailVerifiedAt: { type: Date },
		lastLoginAt: { type: Date },
		reviewDeliveryJobId: { type: Schema.Types.ObjectId, ref: "EmailDeliveryJob" },
		approvedAt: { type: Date },
		approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
		telegramUserId: { type: String },
		registrationExpiresAt: { type: Date },
	},
	{ timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ createdAt: -1, _id: -1 });
userSchema.index(
	{ telegramUserId: 1 },
	{ unique: true, partialFilterExpression: { telegramUserId: { $type: "string" } } },
);
userSchema.index({ registrationExpiresAt: 1 }, { expireAfterSeconds: 0 });

export type UserRecord = InferSchemaType<typeof userSchema>;
export const User = mongoose.models.User ?? mongoose.model("User", userSchema);
