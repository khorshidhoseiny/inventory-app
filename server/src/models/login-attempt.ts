import mongoose, { Schema } from "mongoose";

const loginAttemptSchema = new Schema({
	emailKey: { type: String, required: true },
	ipKey: { type: String, required: true },
	createdAt: { type: Date, required: true },
});

loginAttemptSchema.index({ emailKey: 1, createdAt: -1 });
loginAttemptSchema.index({ ipKey: 1, createdAt: -1 });
loginAttemptSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15 * 60 });

export const LoginAttempt =
	mongoose.models.LoginAttempt ??
	mongoose.model("LoginAttempt", loginAttemptSchema);
