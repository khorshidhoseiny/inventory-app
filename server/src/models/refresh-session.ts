import mongoose, { Schema } from "mongoose";

const refreshSessionSchema = new Schema(
	{
		adminMutationVersion: { type: Number, default: 0, select: false },
		userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
		familyId: { type: String, required: true, unique: true },
		refreshTokenHash: { type: String, required: true },
		csrfTokenHashes: { type: [String], default: [] },
		passwordVerifiedAt: { type: Date, required: true },
		expiresAt: { type: Date, required: true },
		revokedAt: { type: Date },
		revocationReason: { type: String },
	},
	{ timestamps: true },
);

refreshSessionSchema.index({ userId: 1, revokedAt: 1 });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSession =
	mongoose.models.RefreshSession ??
	mongoose.model("RefreshSession", refreshSessionSchema);
