import type { AccountAction, AccountActionResult } from "@inventory/shared";
import mongoose from "mongoose";
import { z } from "zod";
import { AuthError } from "../auth/session.js";
import { AuditEvent } from "../models/audit-event.js";
import { RefreshSession } from "../models/refresh-session.js";
import { User } from "../models/user.js";
import { replaceAccountNotification, type NotificationJobKind } from "./account-notification.js";
import { fenceAdminActor, type AdminActor } from "./admin-authorization.js";

const password = z.string().min(1).max(128).optional();
export const lifecycleBodySchema = z.object({ password }).strict();
export const roleBodySchema = z.object({ role: z.enum(["ADMIN", "STAFF"]), password }).strict();
const jobKinds = { promote: "ACCOUNT_PROMOTED", demote: "ACCOUNT_DEMOTED", suspend: "ACCOUNT_SUSPENDED", reactivate: "ACCOUNT_REACTIVATED" } as const satisfies Record<Exclude<AccountAction, "revoke-sessions">, NotificationJobKind>;
const auditTypes = { promote: "USER_PROMOTED", demote: "USER_DEMOTED", suspend: "USER_SUSPENDED", reactivate: "USER_REACTIVATED", "revoke-sessions": "USER_SESSIONS_REVOKED" } as const;

export async function changeAccount(actor: AdminActor, id: string, action: AccountAction): Promise<AccountActionResult> {
	return mongoose.connection.transaction(async (session) => {
		await fenceAdminActor(actor, session);
		// All actions here are targeted at other accounts; self logout remains available.
		if (actor.id === id.toLowerCase()) throw new AuthError("SELF_MANAGEMENT_FORBIDDEN", 403);
		const user = await User.findById(id).session(session);
		if (!user) throw new AuthError("NOT_FOUND", 404);
		const previous = { role: user.role, status: user.status };
		const valid = action === "promote" ? user.role === "STAFF" && user.status === "active" && Boolean(user.emailVerifiedAt)
			: action === "demote" ? user.role === "ADMIN" && ["active", "suspended"].includes(user.status)
			: action === "suspend" ? user.status === "active"
			: action === "reactivate" ? user.status === "suspended"
			: ["active", "suspended"].includes(user.status);
		if (!valid) throw new AuthError("ACCOUNT_CONFLICT", 409);
		if (user.role === "ADMIN" && user.status === "active" && (action === "demote" || action === "suspend")) {
			const another = await User.exists({ _id: { $ne: user._id }, role: "ADMIN", status: "active" }).session(session);
			if (!another) throw new AuthError("LAST_ACTIVE_ADMIN", 409);
		}
		const role = action === "promote" ? "ADMIN" : action === "demote" ? "STAFF" : user.role;
		const status = action === "suspend" ? "suspended" : action === "reactivate" ? "active" : user.status;
		const now = new Date();
		// A real target write, even for explicit revocation, fences concurrent login.
		const changed = await User.updateOne({ _id: user._id, ...previous }, { $set: { role, status }, $inc: { adminMutationVersion: 1 } }, { session });
		if (changed.matchedCount !== 1) throw new AuthError("ACCOUNT_CONFLICT", 409);
		let revokedSessions = 0;
		if (action !== "reactivate") {
			const revoked = await RefreshSession.updateMany({ userId: user._id, revokedAt: { $exists: false } }, { $set: { revokedAt: now, revocationReason: action, csrfTokenHashes: [] } }, { session });
			revokedSessions = revoked.modifiedCount;
		}
		if (action !== "revoke-sessions") await replaceAccountNotification(user, jobKinds[action], now, session);
		await AuditEvent.create([{ type: auditTypes[action], actorUserId: actor.id, subjectUserId: user._id, metadata: { previous, next: { role, status }, revokedSessions } }], { session });
		return { role, status, revokedSessions } as AccountActionResult;
	});
}
