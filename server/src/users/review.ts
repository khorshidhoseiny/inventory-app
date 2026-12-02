import type { ReviewDecision, ReviewNotification } from "@inventory/shared";
import mongoose from "mongoose";
import { z } from "zod";
import { AuthError } from "../auth/session.js";
import { AuditEvent } from "../models/audit-event.js";
import { EmailDeliveryJob } from "../models/email-delivery-job.js";
import { User } from "../models/user.js";
import { accountNotificationJobs, notificationKind, replaceAccountNotification } from "./account-notification.js";
import { fenceAdminActor, type AdminActor } from "./admin-authorization.js";

export const reviewBodySchema = z.object({
	password: z.string().min(1).max(128).optional(),
	reason: z.string().trim().max(500).optional(),
}).strict();
export const retryReviewSchema = z.object({ jobId: z.string().regex(/^[a-f\d]{24}$/i) }).strict();

export async function decideReview(actor: AdminActor, id: string, decision: ReviewDecision, reason?: string) {
	if (decision !== "reject" && reason) throw new AuthError("INVALID_REQUEST", 400);
	return mongoose.connection.transaction(async (session) => {
		await fenceAdminActor(actor, session);
		const now = new Date();
		const user = await User.findOneAndUpdate({
			_id: id, role: "STAFF", status: decision === "reopen" ? "rejected" : "pending",
			emailVerifiedAt: { $type: "date" },
		}, decision === "approve" ? {
			$set: { status: "active", approvedAt: now, approvedBy: actor.id },
			$unset: { registrationExpiresAt: 1, reviewDeliveryJobId: 1 },
		} : {
			$set: { status: decision === "reject" ? "rejected" : "pending" },
			$unset: { approvedAt: 1, approvedBy: 1, registrationExpiresAt: 1, reviewDeliveryJobId: 1 },
		}, { session, returnDocument: "after" });
		if (!user) {
			if (!await User.exists({ _id: id }).session(session)) throw new AuthError("NOT_FOUND", 404);
			throw new AuthError("REVIEW_CONFLICT", 409);
		}
		await replaceAccountNotification(user, decision === "approve" ? "REVIEW_APPROVED" : decision === "reject" ? "REVIEW_REJECTED" : null, now, session);
		await AuditEvent.create([{
			type: decision === "approve" ? "USER_APPROVED" : decision === "reject" ? "USER_REJECTED" : "USER_REOPENED",
			actorUserId: actor.id, subjectUserId: user._id,
			metadata: { ...(decision === "reject" && reason ? { reason } : {}) },
		}], { session });
		return { status: user.status };
	});
}

export async function getReviewNotification(id: string): Promise<ReviewNotification | null> {
	const user = await User.findById(id).select("reviewDeliveryJobId");
	if (!user) throw new AuthError("NOT_FOUND", 404);
	if (!user.reviewDeliveryJobId) return null;
	const job = await EmailDeliveryJob.findOne({ _id: user.reviewDeliveryJobId, userId: id, kind: { $in: accountNotificationJobs } });
	if (!job) return null;
	const kind = notificationKind(job.kind);
	if (!kind) return null;
	return { id: String(job._id), kind, status: job.status as ReviewNotification["status"], attempts: job.attempts, sentAt: job.sentAt?.toISOString() ?? null };
}

export async function retryReviewNotification(actor: AdminActor, id: string, jobId: string) {
	return mongoose.connection.transaction(async (session) => {
		await fenceAdminActor(actor, session);
		const current = await User.updateOne({ _id: id, reviewDeliveryJobId: jobId, status: { $in: ["active", "rejected", "suspended"] } }, { $inc: { adminMutationVersion: 1 } }, { session, timestamps: false });
		if (current.matchedCount !== 1) throw new AuthError("REVIEW_CONFLICT", 409);
		const changed = await EmailDeliveryJob.updateOne({ _id: jobId, userId: id, kind: { $in: accountNotificationJobs }, status: "failed" }, {
			$set: { status: "pending", attempts: 0, nextAttemptAt: new Date() }, $unset: { lastErrorCode: 1 },
		}, { session });
		if (changed.modifiedCount !== 1) throw new AuthError("REVIEW_CONFLICT", 409);
		await AuditEvent.create([{ type: "REVIEW_EMAIL_RETRY", actorUserId: actor.id, subjectUserId: id, metadata: { jobId } }], { session });
		return { status: "pending" as const };
	});
}
