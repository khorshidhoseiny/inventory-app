import type { ClientSession } from "mongoose";
import { AuthError } from "../auth/session.js";
import { RefreshSession } from "../models/refresh-session.js";
import { User } from "../models/user.js";

export interface AdminActor {
	id: string;
	sessionId: string;
}

/** Write fences, not snapshot reads: a concurrent role/status change or session
 * revocation must conflict with this transaction. Always acquire actor first. */
export async function fenceAdminActor(actor: AdminActor, session: ClientSession) {
	const user = await User.updateOne(
		{ _id: actor.id, role: "ADMIN", status: "active" },
		{ $inc: { adminMutationVersion: 1 } },
		{ session, timestamps: false },
	);
	if (user.matchedCount !== 1) throw new AuthError("FORBIDDEN", 403);
	const current = await RefreshSession.updateOne(
		{ _id: actor.sessionId, userId: actor.id, revokedAt: { $exists: false }, expiresAt: { $gt: new Date() } },
		{ $inc: { adminMutationVersion: 1 } },
		{ session, timestamps: false },
	);
	if (current.matchedCount !== 1) throw new AuthError("AUTH_REQUIRED", 401);
}
