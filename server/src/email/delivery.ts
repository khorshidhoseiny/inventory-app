import { randomUUID } from "node:crypto";
import type { Types } from "mongoose";

import { EmailDeliveryJob } from "../models/email-delivery-job.js";
import { EmailVerificationToken } from "../models/email-verification-token.js";
import { createRandomToken, hashToken } from "../security/token.js";
import type { EmailSender } from "./sender.js";
import { User } from "../models/user.js";
import { notificationKind } from "../users/account-notification.js";
import { StaffInvitation } from "../models/staff-invitation.js";
import { validInvitationFilter } from "../invitations/identity.js";
import { invitationToken } from "../invitations/token.js";
import { accountEmail, invitationEmail, verificationEmail } from "./templates.js";

const retryMinutes = [1, 5, 15, 60, 180] as const;

export class EmailDeliveryService {
	constructor(
		private readonly sender: EmailSender,
		private readonly appBaseUrl: string,
		private readonly invitationSecret?: string,
	) {}

	async deliver(jobId: Types.ObjectId | string): Promise<void> {
		const claimId = randomUUID();
		const job = await EmailDeliveryJob.findOneAndUpdate(
			{ _id: jobId, status: "pending", nextAttemptAt: { $lte: new Date() } },
			{ $set: { status: "processing", claimId }, $inc: { attempts: 1 } },
			{ returnDocument: "after" },
		);
		if (!job) return;
		if (job.kind === "STAFF_INVITATION") {
			await this.deliverInvitation(job, claimId);
			return;
		}
		if (job.kind !== "EMAIL_VERIFICATION") {
			await this.deliverAccountNotification(job, claimId);
			return;
		}

		const token = createRandomToken();
		const now = new Date();
		const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1_000);
		await EmailVerificationToken.deleteMany({ userId: job.userId, usedAt: null });
		await EmailVerificationToken.create({
			userId: job.userId,
			tokenHash: hashToken(token),
			expiresAt,
			cleanupAt: new Date(now.getTime() + 8 * 24 * 60 * 60 * 1_000),
		});

		const verificationUrl = new URL("/verify-email", this.appBaseUrl);
		verificationUrl.searchParams.set("token", token);

		try {
			await this.sender.send(
				verificationEmail(job.recipient, job.locale, verificationUrl.toString()),
			);
			await EmailDeliveryJob.updateOne(
				{ _id: job._id, status: "processing", claimId },
				{ $set: { status: "sent", sentAt: new Date() }, $unset: { lastErrorCode: 1 } },
			);
		} catch (error) {
			const retryIndex = job.attempts - 1;
			const delay = retryMinutes[retryIndex];
			await EmailDeliveryJob.updateOne(
				{ _id: job._id, status: "processing", claimId },
				delay === undefined
					? { $set: { status: "failed", lastErrorCode: "DELIVERY_FAILED" } }
					: {
							$set: {
								status: "pending",
								lastErrorCode: "DELIVERY_FAILED",
								nextAttemptAt: new Date(Date.now() + delay * 60 * 1_000),
							},
						},
			);
			if (error instanceof Error) return;
		}
	}

	private async deliverAccountNotification(job: { _id: Types.ObjectId; userId?: Types.ObjectId | null; kind: string; recipient: string; locale: "en" | "fa"; attempts: number }, claimId: string) {
		const claim = { _id: job._id, status: "processing", claimId };
		try {
			const kind = notificationKind(job.kind);
			const current = job.userId && await User.exists({ _id: job.userId, reviewDeliveryJobId: job._id });
			if (!kind || !current || !await EmailDeliveryJob.exists(claim)) {
				await EmailDeliveryJob.updateOne(claim, { $set: { status: "cancelled" } });
				return;
			}
			await this.sender.send(accountEmail(job.recipient, job.locale, kind, this.appBaseUrl));
			await EmailDeliveryJob.updateOne(claim, { $set: { status: "sent", sentAt: new Date() }, $unset: { lastErrorCode: 1, claimId: 1 } });
		} catch {
			await this.retryNotification(claim, job.attempts);
		}
	}

	private async deliverInvitation(job: { _id: Types.ObjectId; invitationId?: Types.ObjectId | null; recipient: string; locale: "en" | "fa"; attempts: number }, claimId: string) {
		const claim = { _id: job._id, status: "processing", claimId };
		try {
			const record = await StaffInvitation.findOne({ _id: job.invitationId, jobId: job._id, ...validInvitationFilter(new Date()) }).select("+tokenHash");
			if (!record || !await EmailDeliveryJob.exists(claim)) {
				await EmailDeliveryJob.updateOne(claim, { $set: { status: "cancelled" }, $unset: { claimId: 1 } });
				return;
			}
			if (!this.invitationSecret) throw new Error("Invitation key missing");
			const token = invitationToken(String(record._id), this.invitationSecret);
			if (hashToken(token) !== record.tokenHash) throw new Error("Invitation key changed");
			const url = new URL("/accept-invitation", this.appBaseUrl);
			url.hash = new URLSearchParams({ token }).toString();
			await this.sender.send(invitationEmail(job.recipient, job.locale, url.toString()));
			await EmailDeliveryJob.updateOne(claim, { $set: { status: "sent", sentAt: new Date() }, $unset: { lastErrorCode: 1, claimId: 1 } });
		} catch {
			await this.retryNotification(claim, job.attempts);
		}
	}

	private async retryNotification(claim: { _id: Types.ObjectId; status: string; claimId: string }, attempts: number) {
		// Three automatic retries after the initial attempt; verification keeps its existing five.
		const delay = [1, 5, 15][attempts - 1];
		await EmailDeliveryJob.updateOne(claim, delay === undefined
			? { $set: { status: "failed", lastErrorCode: "DELIVERY_FAILED" }, $unset: { claimId: 1 } }
			: { $set: { status: "pending", lastErrorCode: "DELIVERY_FAILED", nextAttemptAt: new Date(Date.now() + delay * 60_000) }, $unset: { claimId: 1 } });
	}

	async deliverDue(): Promise<void> {
		await EmailDeliveryJob.updateMany(
			{
				status: "processing",
				updatedAt: { $lt: new Date(Date.now() - 10 * 60 * 1_000) },
			},
			{ $set: { status: "pending", nextAttemptAt: new Date() }, $unset: { claimId: 1 } },
		);
		const dueJobs = await EmailDeliveryJob.find({
			status: "pending",
			nextAttemptAt: { $lte: new Date() },
		})
			.select("_id")
			.limit(20);
		await Promise.all(dueJobs.map((job) => this.deliver(job._id)));
	}
}
