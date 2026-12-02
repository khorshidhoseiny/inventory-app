import mongoose, { Schema, type ClientSession } from "mongoose";
import { hashToken } from "../security/token.js";
import { StaffInvitation } from "../models/staff-invitation.js";

// All public email registration and invitation writes serialize on the same address.
// Durable lock rows deliberately have no TTL (deleting a lock would reopen a race).
const schema = new Schema({ _id: String, version: { type: Number, default: 0 } });
export const EmailIdentity = mongoose.models.EmailIdentity ?? mongoose.model("EmailIdentity", schema);
const key = (email: string) => hashToken(email);
export async function prepareEmailIdentity(email: string) {
	try { await EmailIdentity.updateOne({ _id: key(email) }, { $setOnInsert: { version: 0 } }, { upsert: true }); }
	catch (error) { if (!(error instanceof Error && "code" in error && error.code === 11000)) throw error; }
}
export async function fenceEmailIdentity(email: string, session: ClientSession) {
	const result = await EmailIdentity.updateOne({ _id: key(email) }, { $inc: { version: 1 } }, { session });
	if (result.matchedCount !== 1) throw new Error("Email identity fence missing");
}
export function validInvitationFilter(now: Date) {
	return { acceptedAt: { $exists: false }, revokedAt: { $exists: false }, expiresAt: { $gt: now } };
}
export async function hasLiveInvitation(email: string, now: Date, session: ClientSession) {
	return Boolean(await StaffInvitation.exists({ email, ...validInvitationFilter(now) }).session(session));
}
