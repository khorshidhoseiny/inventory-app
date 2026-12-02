import { randomBytes } from "node:crypto";
import mongoose, { Types, type ClientSession } from "mongoose";
import { z } from "zod";
import { passwordPolicy, type StaffInvitationView, type SessionUser } from "@inventory/shared";
import { AuthError, type SessionService } from "../auth/session.js";
import { AuditEvent } from "../models/audit-event.js";
import { EmailDeliveryJob } from "../models/email-delivery-job.js";
import { StaffInvitation } from "../models/staff-invitation.js";
import { User } from "../models/user.js";
import { hashPassword } from "../security/password.js";
import { hashToken } from "../security/token.js";
import { fenceAdminActor, type AdminActor } from "../users/admin-authorization.js";
import { fenceEmailIdentity, prepareEmailIdentity, validInvitationFilter } from "./identity.js";
import { invitationToken } from "./token.js";

export const createInvitationSchema = z.object({ name: z.string().trim().min(1).max(100), email: z.string().trim().toLowerCase().email().max(254), locale: z.enum(["en", "fa"]) }).strict();
export const invitationTokenSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
export const acceptInvitationSchema = invitationTokenSchema.extend({ password: z.string().min(passwordPolicy.minLength).max(passwordPolicy.maxLength), confirmPassword: z.string().max(passwordPolicy.maxLength) }).strict().refine((data) => data.password === data.confirmPassword, { path: ["confirmPassword"], message: "PASSWORDS_DO_NOT_MATCH" });
export const invitationPageSchema = z.object({ page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).optional().transform((page) => page ?? 1), limit: z.enum(["10", "20", "50"]).default("10").transform(Number) }).strict();
type CreateInput = z.infer<typeof createInvitationSchema>;
const invalid = () => new AuthError("INVITATION_UNAVAILABLE", 400);
const conflict = () => new AuthError("INVITATION_CONFLICT", 409);
const hour = 3_600_000;

export class InvitationService {
	constructor(private readonly secret: string, private readonly sessions: SessionService, private readonly now = () => new Date()) {}

	async list(page: number, limit: number) {
		const now = this.now();
		const [records, total] = await Promise.all([StaffInvitation.find().sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(), StaffInvitation.countDocuments()]);
		const jobs = await EmailDeliveryJob.find({ _id: { $in: records.map((record) => record.jobId) } }).select("status").lean<{ _id: Types.ObjectId; status: StaffInvitationView["deliveryStatus"] }[]>();
		const byId = new Map(jobs.map((job) => [String(job._id), job.status]));
		const items: StaffInvitationView[] = records.map((record) => {
			const deliveryStatus = byId.get(String(record.jobId));
			return { id: String(record._id), name: record.name, email: record.email, locale: record.locale === "fa" ? "fa" : "en", status: record.acceptedAt ? "accepted" : record.revokedAt ? "revoked" : record.expiresAt <= now ? "expired" : "pending", deliveryStatus: deliveryStatus ?? "cancelled", createdAt: record.createdAt.toISOString(), expiresAt: record.expiresAt.toISOString() };
		});
		return { items, total, page, limit };
	}

	async create(actor: AdminActor, input: CreateInput) {
		await prepareEmailIdentity(input.email);
		return mongoose.connection.transaction(async (session) => {
			await fenceAdminActor(actor, session);
			await fenceEmailIdentity(input.email, session);
			return this.issue(actor, input, session);
		});
	}

	private async issue(actor: AdminActor, input: CreateInput, session: ClientSession) {
		const now = this.now();
		if (await User.exists({ email: input.email }).session(session)) throw new AuthError("EMAIL_ALREADY_REGISTERED", 409);
		if (await StaffInvitation.countDocuments({ email: input.email, createdAt: { $gt: new Date(now.getTime() - hour) } }).session(session) >= 3) throw new AuthError("RATE_LIMITED", 429);
		const previous = await StaffInvitation.find({ email: input.email, ...validInvitationFilter(now) }).session(session);
		for (const record of previous) await this.cancel(record._id, record.jobId, now, session);
		// Unlike timestamp-derived ObjectIds, the invitation ID has 96 random bits.
		const id = new Types.ObjectId(randomBytes(12));
		const jobId = new Types.ObjectId();
		await StaffInvitation.create([{ _id: id, ...input, createdBy: actor.id, tokenHash: hashToken(invitationToken(String(id), this.secret)), expiresAt: new Date(now.getTime() + 72 * hour), createdAt: now, jobId }], { session });
		await EmailDeliveryJob.create([{ _id: jobId, invitationId: id, kind: "STAFF_INVITATION", recipient: input.email, locale: input.locale, status: "pending", nextAttemptAt: now }], { session });
		await AuditEvent.create([{ type: "STAFF_INVITATION_CREATED", actorUserId: actor.id, metadata: { invitationId: String(id), replaced: previous.map((record) => String(record._id)) } }], { session });
		return { id: String(id) };
	}

	private async cancel(id: Types.ObjectId, jobId: Types.ObjectId, now: Date, session: ClientSession) {
		await StaffInvitation.updateOne({ _id: id }, { $set: { revokedAt: now } }, { session });
		await EmailDeliveryJob.updateOne({ _id: jobId, status: { $in: ["pending", "processing", "failed"] } }, { $set: { status: "cancelled" } }, { session });
	}

	async change(actor: AdminActor, id: string, action: "revoke" | "replace" | "retry") {
		const initial = await StaffInvitation.findById(id);
		if (!initial) throw conflict();
		await prepareEmailIdentity(initial.email);
		return mongoose.connection.transaction(async (session) => {
			await fenceAdminActor(actor, session);
			await fenceEmailIdentity(initial.email, session);
			const now = this.now();
			const record = await StaffInvitation.findOne({ _id: id, acceptedAt: { $exists: false }, revokedAt: { $exists: false } }).session(session);
			if (!record || (action !== "replace" && record.expiresAt <= now)) throw conflict();
			if (action === "replace") {
				if (await StaffInvitation.exists({ email: record.email, createdAt: { $gte: record.createdAt }, _id: { $ne: record._id } }).session(session)) throw conflict();
				// Expired predecessor must also become unusable for further replacements.
				if (record.expiresAt <= now) await this.cancel(record._id, record.jobId, now, session);
				return this.issue(actor, { name: record.name, email: record.email, locale: record.locale === "fa" ? "fa" : "en" }, session);
			}
			if (action === "revoke") await this.cancel(record._id, record.jobId, now, session);
			else {
				const result = await EmailDeliveryJob.updateOne({ _id: record.jobId, status: "failed" }, { $set: { status: "pending", attempts: 0, nextAttemptAt: now }, $unset: { lastErrorCode: 1, claimId: 1 } }, { session });
				if (result.modifiedCount !== 1) throw conflict();
			}
			await AuditEvent.create([{ type: action === "revoke" ? "STAFF_INVITATION_REVOKED" : "STAFF_INVITATION_RETRY", actorUserId: actor.id, metadata: { invitationId: id } }], { session });
			return { id };
		});
	}

	async preview(token: string) {
		const record = await StaffInvitation.findOne({ tokenHash: hashToken(token), ...validInvitationFilter(this.now()) });
		if (!record || await User.exists({ email: record.email })) throw invalid();
		return { name: record.name, email: record.email, locale: record.locale === "fa" ? "fa" : "en" };
	}

	async accept(input: z.infer<typeof acceptInvitationSchema>) {
		const filter = { tokenHash: hashToken(input.token) };
		const initial = await StaffInvitation.findOne({ ...filter, ...validInvitationFilter(this.now()) });
		if (!initial) throw invalid();
		await prepareEmailIdentity(initial.email);
		const passwordHash = await hashPassword(input.password);
		try {
			return await mongoose.connection.transaction(async (session) => {
				await fenceEmailIdentity(initial.email, session);
				const now = this.now();
				const record = await StaffInvitation.findOne({ ...filter, ...validInvitationFilter(now) }).session(session);
				if (!record || await User.exists({ email: initial.email }).session(session)) throw invalid();
				const [user] = await User.create([{ name: record.name, email: record.email, passwordHash, role: "STAFF", status: "active", preferredLanguage: record.locale, emailVerifiedAt: now, approvedAt: now, approvedBy: record.createdBy, lastLoginAt: now }], { session });
				if (!user) throw new Error("Invitation user creation failed");
				await StaffInvitation.updateOne({ _id: record._id }, { $set: { acceptedAt: now, acceptedUserId: user._id } }, { session });
				await EmailDeliveryJob.updateOne({ _id: record.jobId, status: { $in: ["pending", "processing", "failed"] } }, { $set: { status: "cancelled" } }, { session });
				await AuditEvent.create([{ type: "STAFF_INVITATION_ACCEPTED", actorUserId: user._id, subjectUserId: user._id, metadata: { invitationId: String(record._id), invitedBy: String(record.createdBy) } }], { session });
				const view: SessionUser = { id: String(user._id), name: user.name, email: user.email, role: "STAFF", status: "active", preferredLanguage: user.preferredLanguage };
				return this.sessions.createInvitationSession(view, session, now);
			});
		} catch (error) {
			if (error instanceof Error && "code" in error && error.code === 11000) throw invalid();
			throw error;
		}
	}
}
