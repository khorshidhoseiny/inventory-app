import type { Types } from "mongoose";

import { EmailDeliveryJob } from "../models/email-delivery-job.js";
import { EmailVerificationToken } from "../models/email-verification-token.js";
import { createRandomToken, hashToken } from "../security/token.js";
import type { EmailSender } from "./sender.js";
import { verificationEmail } from "./templates.js";

const retryMinutes = [1, 5, 15, 60, 180] as const;

export class EmailDeliveryService {
	constructor(
		private readonly sender: EmailSender,
		private readonly appBaseUrl: string,
	) {}

	async deliver(jobId: Types.ObjectId | string): Promise<void> {
		const job = await EmailDeliveryJob.findOneAndUpdate(
			{ _id: jobId, status: "pending", nextAttemptAt: { $lte: new Date() } },
			{ $set: { status: "processing" }, $inc: { attempts: 1 } },
			{ returnDocument: "after" },
		);
		if (!job) return;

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
				{ _id: job._id },
				{ $set: { status: "sent", sentAt: new Date() }, $unset: { lastErrorCode: 1 } },
			);
		} catch (error) {
			const retryIndex = job.attempts - 1;
			const delay = retryMinutes[retryIndex];
			await EmailDeliveryJob.updateOne(
				{ _id: job._id },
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

	async deliverDue(): Promise<void> {
		await EmailDeliveryJob.updateMany(
			{
				status: "processing",
				updatedAt: { $lt: new Date(Date.now() - 10 * 60 * 1_000) },
			},
			{ $set: { status: "pending", nextAttemptAt: new Date() } },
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
