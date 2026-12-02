import mongoose, { type ClientSession, type Types } from "mongoose";
import { z } from "zod";

import type { EmailDeliveryService } from "../email/delivery.js";
import { AuditEvent } from "../models/audit-event.js";
import { EmailDeliveryJob } from "../models/email-delivery-job.js";
import { EmailVerificationToken } from "../models/email-verification-token.js";
import { User } from "../models/user.js";
import { VerificationRateLimit } from "../models/verification-rate-limit.js";
import { passwordPolicy } from "@inventory/shared";
import { hashPassword } from "../security/password.js";
import { hashRateLimitValue, hashToken } from "../security/token.js";

import { fenceEmailIdentity, hasLiveInvitation, prepareEmailIdentity } from "../invitations/identity.js";

const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const emailRegistrationSchema = z
	.object({
		name: z.string().trim().min(1).max(100),
		email: emailSchema,
		password: z
			.string()
			.min(passwordPolicy.minLength)
			.max(passwordPolicy.maxLength),
		confirmPassword: z.string(),
		locale: z.enum(["en", "fa"]),
	})
	.strict()
	.refine((data) => data.password === data.confirmPassword, {
		path: ["confirmPassword"],
		message: "PASSWORDS_DO_NOT_MATCH",
	});

export const resendVerificationSchema = z
	.object({ email: emailSchema })
	.strict();

export const verifyEmailSchema = z
	.object({ token: z.string().min(20).max(200) })
	.strict();

export type EmailRegistrationInput = z.infer<typeof emailRegistrationSchema>;

export class RegistrationError extends Error {
	constructor(
		readonly code: string,
		readonly status: number,
	) {
		super(code);
		this.name = "RegistrationError";
	}
}

interface RegistrationServiceOptions {
	delivery: EmailDeliveryService;
	rateLimitSecret: string;
	now?: () => Date;
}

export class RegistrationService {
	readonly #delivery: EmailDeliveryService;
	readonly #rateLimitSecret: string;
	readonly #now: () => Date;

	constructor(options: RegistrationServiceOptions) {
		this.#delivery = options.delivery;
		this.#rateLimitSecret = options.rateLimitSecret;
		this.#now = options.now ?? (() => new Date());
	}

	async register(input: EmailRegistrationInput, ip: string): Promise<void> {
		const normalized = emailRegistrationSchema.parse(input);
		await prepareEmailIdentity(normalized.email);
		const passwordHash = await hashPassword(normalized.password);
		let jobId: Types.ObjectId | undefined;

		try {
			await mongoose.connection.transaction(async (session) => {
				const now = this.#now();
				await fenceEmailIdentity(normalized.email, session);
				if (await hasLiveInvitation(normalized.email, now, session)) return;
				let existing = await User.findOne({ email: normalized.email }).session(
					session,
				);

				if (
					existing?.status === "pending" &&
					!existing.emailVerifiedAt &&
					existing.registrationExpiresAt &&
					existing.registrationExpiresAt <= now
				) {
					await Promise.all([
						User.deleteOne({ _id: existing._id }).session(session),
						EmailVerificationToken.deleteMany({ userId: existing._id }).session(
							session,
						),
						EmailDeliveryJob.updateMany(
							{ userId: existing._id, status: { $in: ["pending", "processing"] } },
							{ $set: { status: "cancelled" } },
						).session(session),
					]);
					existing = null;
				}

				if (existing) {
					if (existing.status === "pending" && !existing.emailVerifiedAt) {
						await this.consumeSendLimits(normalized.email, ip, session, now);
						jobId = await this.queueVerification(
							existing._id,
							existing.email,
							existing.preferredLanguage,
							session,
							now,
						);
						return;
					}
					throw new RegistrationError("EMAIL_ALREADY_REGISTERED", 409);
				}

				await this.consumeSendLimits(normalized.email, ip, session, now);
				const [user] = await User.create(
					[
						{
							name: normalized.name,
							email: normalized.email,
							passwordHash,
							role: "STAFF",
							status: "pending",
							preferredLanguage: normalized.locale,
							registrationExpiresAt: new Date(
								now.getTime() + 7 * 24 * 60 * 60 * 1_000,
							),
						},
					],
					{ session },
				);
				if (!user) throw new Error("User creation failed");

				jobId = await this.queueVerification(
					user._id,
					user.email,
					user.preferredLanguage,
					session,
					now,
				);
				await AuditEvent.create(
					[
						{
							type: "USER_REGISTERED",
							subjectUserId: user._id,
							metadata: { method: "email", locale: normalized.locale },
						},
					],
					{ session },
				);
			});
		} catch (error) {
			if (
				error instanceof RegistrationError ||
				!(error instanceof Error && "code" in error && error.code === 11_000)
			) {
				throw error;
			}
			throw new RegistrationError("EMAIL_ALREADY_REGISTERED", 409);
		}

		if (jobId) await this.#delivery.deliver(jobId);
	}

	async resend(emailInput: string, ip: string): Promise<void> {
		const email = emailSchema.parse(emailInput);
		let jobId: Types.ObjectId | undefined;
		try {
			await mongoose.connection.transaction(async (session) => {
				const now = this.#now();
				await this.consumeSendLimits(email, ip, session, now);
				const user = await User.findOne({
					email,
					status: "pending",
					emailVerifiedAt: { $exists: false },
					registrationExpiresAt: { $gt: now },
				}).session(session);
				if (!user) return;
				jobId = await this.queueVerification(
					user._id,
					user.email,
					user.preferredLanguage,
					session,
					now,
				);
			});
		} catch (error) {
			if (!(error instanceof RegistrationError && error.code === "RATE_LIMITED")) {
				throw error;
			}
		}

		if (jobId) await this.#delivery.deliver(jobId);
	}

	async verify(token: string): Promise<void> {
		const tokenHash = hashToken(token);
		await mongoose.connection.transaction(async (session) => {
			const record = await EmailVerificationToken.findOne({ tokenHash }).session(
				session,
			);
			if (!record) throw new RegistrationError("VERIFICATION_INVALID", 400);
			if (record.usedAt)
				throw new RegistrationError("VERIFICATION_ALREADY_USED", 409);
			const now = this.#now();
			if (record.expiresAt <= now)
				throw new RegistrationError("VERIFICATION_EXPIRED", 410);

			const claimed = await EmailVerificationToken.updateOne(
				{ _id: record._id, usedAt: { $exists: false } },
				{ $set: { usedAt: now } },
			).session(session);
			if (claimed.modifiedCount !== 1)
				throw new RegistrationError("VERIFICATION_ALREADY_USED", 409);

			const user = await User.findOneAndUpdate(
				{ _id: record.userId, status: "pending", emailVerifiedAt: { $exists: false } },
				{ $set: { emailVerifiedAt: now }, $unset: { registrationExpiresAt: 1 } },
				{ returnDocument: "after", session },
			);
			if (!user) throw new RegistrationError("VERIFICATION_INVALID", 400);

			await AuditEvent.create(
				[
					{
						type: "EMAIL_VERIFIED",
						subjectUserId: user._id,
						metadata: { method: "link" },
					},
				],
				{ session },
			);
		});
	}

	private async consumeSendLimits(
		email: string,
		ip: string,
		session: ClientSession,
		now: Date,
	): Promise<void> {
		const windowStartedAt = new Date(now);
		windowStartedAt.setUTCMinutes(0, 0, 0);
		const keys = [
			`email:${hashRateLimitValue(email, this.#rateLimitSecret)}`,
			`ip:${hashRateLimitValue(ip, this.#rateLimitSecret)}`,
		];

		for (const key of keys) {
			const bucket = await VerificationRateLimit.findOne({
				key,
				windowStartedAt,
			}).session(session);
			if (bucket && bucket.count >= 3)
				throw new RegistrationError("RATE_LIMITED", 429);
			if (bucket) {
				bucket.count += 1;
				await bucket.save({ session });
			} else {
				await VerificationRateLimit.create(
					[
						{
							key,
							windowStartedAt,
							count: 1,
							cleanupAt: new Date(windowStartedAt.getTime() + 2 * 60 * 60 * 1_000),
						},
					],
					{ session },
				);
			}
		}
	}

	private async queueVerification(
		userId: Types.ObjectId,
		recipient: string,
		locale: "en" | "fa",
		session: ClientSession,
		now: Date,
	): Promise<Types.ObjectId> {
		await Promise.all([
			EmailVerificationToken.deleteMany({ userId, usedAt: { $exists: false } }).session(
				session,
			),
			EmailDeliveryJob.updateMany(
				{ userId, kind: "EMAIL_VERIFICATION", status: { $in: ["pending", "processing"] } },
				{ $set: { status: "cancelled" } },
			).session(session),
		]);
		const [job] = await EmailDeliveryJob.create(
			[
				{
					kind: "EMAIL_VERIFICATION",
					userId,
					recipient,
					locale,
					status: "pending",
					attempts: 0,
					nextAttemptAt: now,
				},
			],
			{ session },
		);
		if (!job) throw new Error("Email job creation failed");
		return job._id;
	}
}
