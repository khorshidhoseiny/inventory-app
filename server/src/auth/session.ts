import type { SessionUser } from "@inventory/shared";
import {
	createHash,
	randomBytes,
	randomUUID,
	timingSafeEqual,
} from "node:crypto";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import mongoose, { Types, type ClientSession } from "mongoose";
import { z } from "zod";

import { AuditEvent } from "../models/audit-event.js";
import { LoginAttempt } from "../models/login-attempt.js";
import { RefreshSession } from "../models/refresh-session.js";
import { User } from "../models/user.js";
import { hashPassword, verifyPassword } from "../security/password.js";
import { hashRateLimitValue, hashToken } from "../security/token.js";

export const accessLifetimeSeconds = 15 * 60;
export const refreshLifetimeSeconds = 7 * 24 * 60 * 60;
const loginWindowMilliseconds = 15 * 60 * 1_000;
const loginFailureLimit = 10;

export const loginSchema = z
	.object({
		email: z.string().trim().toLowerCase().email().max(254),
		password: z.string().min(1).max(128),
	})
	.strict();

export class AuthError extends Error {
	constructor(
		readonly code: string,
		readonly status: number,
	) {
		super(code);
		this.name = "AuthError";
	}
}

interface SessionClaims extends JWTPayload {
	kind: "access" | "refresh";
	sid: string;
	fid: string;
}

interface SessionPair {
	accessToken: string;
	refreshToken: string;
	refreshTokenHash: string;
}

interface SessionServiceOptions {
	secret: string;
	rateLimitSecret: string;
	now?: () => Date;
}

function userView(user: {
	_id: Types.ObjectId;
	name: string;
	email: string;
	role: "ADMIN" | "STAFF";
	status: string;
	preferredLanguage: "en" | "fa";
}): SessionUser {
	if (user.status !== "active") throw new AuthError("AUTH_REQUIRED", 401);
	return {
		id: user._id.toString(),
		name: user.name,
		email: user.email,
		role: user.role,
		status: "active",
		preferredLanguage: user.preferredLanguage,
	};
}

export class SessionService {
	readonly #accessKey: Uint8Array;
	readonly #refreshKey: Uint8Array;
	readonly #rateLimitSecret: string;
	readonly #now: () => Date;
	readonly #dummyHash: Promise<string>;

	constructor(options: SessionServiceOptions) {
		this.#accessKey = this.deriveKey(options.secret, "inventory-access");
		this.#refreshKey = this.deriveKey(options.secret, "inventory-refresh");
		this.#rateLimitSecret = options.rateLimitSecret;
		this.#now = options.now ?? (() => new Date());
		this.#dummyHash = hashPassword(randomBytes(24).toString("base64url"));
	}

	async login(input: z.infer<typeof loginSchema>, ip: string) {
		const credentials = loginSchema.parse(input);
		const keys = this.loginKeys(credentials.email, ip);
		await this.assertLoginAllowed(keys);
		const user = await User.findOne({ email: credentials.email }).select(
			"+passwordHash",
		);
		const valid = await verifyPassword(
			user?.passwordHash ?? (await this.#dummyHash),
			credentials.password,
		);
		if (!user || !valid) {
			await LoginAttempt.create({ ...keys, createdAt: this.#now() });
			throw new AuthError("INVALID_CREDENTIALS", 401);
		}
		if (user.status !== "active") {
			throw new AuthError(`ACCOUNT_${user.status.toUpperCase()}`, 403);
		}

		const now = this.#now();
		return mongoose.connection.transaction(async (session) => {
			const stillActive = await User.updateOne(
				{ _id: user._id, status: "active", role: user.role, passwordHash: user.passwordHash },
				{ $max: { lastLoginAt: now }, $inc: { adminMutationVersion: 1 } },
				{ session },
			);
			if (stillActive.matchedCount !== 1) throw new AuthError("AUTH_REQUIRED", 401);
			await LoginAttempt.deleteMany({ emailKey: keys.emailKey }).session(session);
			return this.persistLoginSession(userView(user), session, now, "password");
		});
	}

	/** Only called by invitation redemption inside the user-creation transaction. */
	async createInvitationSession(user: SessionUser, session: ClientSession, now: Date) {
		return this.persistLoginSession(user, session, now, "invitation");
	}

	private async persistLoginSession(user: SessionUser, session: ClientSession, now: Date, method: "password" | "invitation") {
		const sessionId = new Types.ObjectId();
		const familyId = randomUUID();
		const pair = await this.issuePair(String(sessionId), familyId, user.id, now);
		await RefreshSession.create([{ _id: sessionId, userId: user.id, familyId, refreshTokenHash: pair.refreshTokenHash, passwordVerifiedAt: now, expiresAt: new Date(now.getTime() + refreshLifetimeSeconds * 1_000) }], { session });
		await AuditEvent.create([{ type: "USER_LOGIN", actorUserId: user.id, subjectUserId: user.id, metadata: { method, sessionFamilyId: familyId } }], { session });
		return { user, ...pair };
	}

	async currentUser(accessToken: string): Promise<SessionUser> {
		const claims = await this.verifyToken(accessToken, "access");
		const session = await RefreshSession.findOne({
			_id: claims.sid,
			familyId: claims.fid,
			userId: claims.sub,
			revokedAt: { $exists: false },
			expiresAt: { $gt: this.#now() },
		});
		if (!session) throw new AuthError("AUTH_REQUIRED", 401);
		const user = await User.findById(claims.sub);
		if (user?.status !== "active") throw new AuthError("AUTH_REQUIRED", 401);
		return userView(user);
	}

	/** Mutations require the current access session and session-bound CSRF. */
	async authorizeAdminMutation(accessToken: string, csrfToken: string, ip: string, recentPassword = false, password?: string) {
		const claims = await this.verifyToken(accessToken, "access");
		const filter = { _id: claims.sid, familyId: claims.fid, userId: claims.sub, revokedAt: { $exists: false }, expiresAt: { $gt: this.#now() } };
		const session = await RefreshSession.findOne(filter);
		if (!session) throw new AuthError("AUTH_REQUIRED", 401);
		this.assertCsrf(session.csrfTokenHashes, csrfToken);
		const user = await User.findOne({ _id: claims.sub, status: "active" }).select("+passwordHash");
		if (!user) throw new AuthError("AUTH_REQUIRED", 401);
		if (user.role !== "ADMIN") throw new AuthError("FORBIDDEN", 403);
		const now = this.#now();
		if (recentPassword && (!session.passwordVerifiedAt || now.getTime() - session.passwordVerifiedAt.getTime() > 600_000)) {
			if (!password) throw new AuthError("PASSWORD_REAUTH_REQUIRED", 403);
			const keys = this.loginKeys(user.email, ip);
			await this.assertLoginAllowed(keys);
			if (!await verifyPassword(user.passwordHash, password)) {
				await LoginAttempt.create({ ...keys, createdAt: now });
				throw new AuthError("INVALID_REAUTH_PASSWORD", 403);
			}
			const updated = await RefreshSession.updateOne(filter, { $set: { passwordVerifiedAt: now } });
			if (updated.matchedCount !== 1) throw new AuthError("AUTH_REQUIRED", 401);
		}
		return { ...userView(user), sessionId: String(session._id) };
	}

	async createCsrfToken(accessToken?: string, refreshToken?: string) {
		let claims: SessionClaims;
		if (accessToken) {
			try {
				claims = await this.verifyToken(accessToken, "access");
			} catch {
				if (!refreshToken) throw new AuthError("AUTH_REQUIRED", 401);
				claims = await this.verifyToken(refreshToken, "refresh");
			}
		} else if (refreshToken) {
			claims = await this.verifyToken(refreshToken, "refresh");
		} else {
			throw new AuthError("AUTH_REQUIRED", 401);
		}

		const query: Record<string, unknown> = {
			_id: claims.sid,
			familyId: claims.fid,
			userId: claims.sub,
			revokedAt: { $exists: false },
			expiresAt: { $gt: this.#now() },
		};
		if (claims.kind === "refresh" && refreshToken) {
			query.refreshTokenHash = hashToken(refreshToken);
		}
		const user = await User.findOne({ _id: claims.sub, status: "active" });
		if (!user) throw new AuthError("AUTH_REQUIRED", 401);
		const token = randomBytes(32).toString("base64url");
		const session = await RefreshSession.findOneAndUpdate(
			query,
			{
				$push: { csrfTokenHashes: { $each: [hashToken(token)], $slice: -10 } },
			},
			{ returnDocument: "after" },
		);
		if (!session) throw new AuthError("AUTH_REQUIRED", 401);
		return token;
	}

	async refresh(refreshToken: string, csrfToken: string) {
		const claims = await this.verifyToken(refreshToken, "refresh");
		const session = await RefreshSession.findOne({
			_id: claims.sid,
			familyId: claims.fid,
			userId: claims.sub,
		});
		if (!session || session.revokedAt || session.expiresAt <= this.#now()) {
			throw new AuthError("AUTH_REQUIRED", 401);
		}
		if (session.refreshTokenHash !== hashToken(refreshToken)) {
			await this.revokeReplay(session._id, session.userId, session.familyId);
			throw new AuthError("AUTH_SESSION_REVOKED", 401);
		}
		this.assertCsrf(session.csrfTokenHashes, csrfToken);
		const user = await User.findOne({ _id: claims.sub, status: "active" });
		if (!user) throw new AuthError("AUTH_REQUIRED", 401);
		const now = this.#now();
		const pair = await this.issuePair(
			session._id.toString(),
			session.familyId,
			user._id.toString(),
			now,
		);
		const rotated = await RefreshSession.updateOne(
			{
				_id: session._id,
				refreshTokenHash: session.refreshTokenHash,
				revokedAt: { $exists: false },
			},
			{
				$set: {
					refreshTokenHash: pair.refreshTokenHash,
					csrfTokenHashes: [],
					expiresAt: new Date(now.getTime() + refreshLifetimeSeconds * 1_000),
				},
			},
		);
		if (rotated.modifiedCount !== 1) {
			await this.revokeReplay(session._id, session.userId, session.familyId);
			throw new AuthError("AUTH_SESSION_REVOKED", 401);
		}
		return { user: userView(user), ...pair };
	}

	async logout(refreshToken: string, csrfToken: string): Promise<void> {
		const claims = await this.verifyToken(refreshToken, "refresh");
		const session = await RefreshSession.findOne({
			_id: claims.sid,
			familyId: claims.fid,
		});
		if (!session || session.revokedAt) return;
		if (session.refreshTokenHash !== hashToken(refreshToken)) {
			await this.revokeReplay(session._id, session.userId, session.familyId);
			throw new AuthError("AUTH_SESSION_REVOKED", 401);
		}
		this.assertCsrf(session.csrfTokenHashes, csrfToken);
		const now = this.#now();
		await mongoose.connection.transaction(async (transaction) => {
			const revoked = await RefreshSession.updateOne(
				{ _id: session._id, revokedAt: { $exists: false } },
				{
					$set: {
						revokedAt: now,
						revocationReason: "logout",
						csrfTokenHashes: [],
					},
				},
			).session(transaction);
			if (revoked.modifiedCount !== 1) return;
			await AuditEvent.create(
				[
					{
						type: "USER_LOGOUT",
						actorUserId: session.userId,
						subjectUserId: session.userId,
						metadata: { sessionFamilyId: session.familyId },
					},
				],
				{ session: transaction },
			);
		});
	}

	private async issuePair(
		sessionId: string,
		familyId: string,
		userId: string,
		now: Date,
	): Promise<SessionPair> {
		const common = { sid: sessionId, fid: familyId };
		const issuedAt = Math.floor(now.getTime() / 1_000);
		const accessToken = await new SignJWT({ ...common, kind: "access" })
			.setProtectedHeader({ alg: "HS256" })
			.setIssuer("inventory-api")
			.setAudience("inventory-client")
			.setSubject(userId)
			.setIssuedAt(issuedAt)
			.setJti(randomUUID())
			.setExpirationTime(issuedAt + accessLifetimeSeconds)
			.sign(this.#accessKey);
		const refreshToken = await new SignJWT({ ...common, kind: "refresh" })
			.setProtectedHeader({ alg: "HS256" })
			.setIssuer("inventory-api")
			.setAudience("inventory-client")
			.setSubject(userId)
			.setIssuedAt(issuedAt)
			.setJti(randomUUID())
			.setExpirationTime(issuedAt + refreshLifetimeSeconds)
			.sign(this.#refreshKey);
		return {
			accessToken,
			refreshToken,
			refreshTokenHash: hashToken(refreshToken),
		};
	}

	private async verifyToken(
		token: string,
		kind: "access" | "refresh",
	): Promise<SessionClaims> {
		try {
			const { payload } = await jwtVerify(
				token,
				kind === "access" ? this.#accessKey : this.#refreshKey,
				{
					algorithms: ["HS256"],
					issuer: "inventory-api",
					audience: "inventory-client",
					currentDate: this.#now(),
				},
			);
			if (
				payload.kind !== kind ||
				!payload.sub ||
				typeof payload.sid !== "string" ||
				typeof payload.fid !== "string"
			) {
				throw new Error("Invalid claims");
			}
			return payload as SessionClaims;
		} catch {
			throw new AuthError("AUTH_REQUIRED", 401);
		}
	}

	private async assertLoginAllowed(keys: {
		emailKey: string;
		ipKey: string;
	}): Promise<void> {
		const since = new Date(this.#now().getTime() - loginWindowMilliseconds);
		const [emailFailures, ipFailures] = await Promise.all([
			LoginAttempt.countDocuments({
				emailKey: keys.emailKey,
				createdAt: { $gt: since },
			}),
			LoginAttempt.countDocuments({
				ipKey: keys.ipKey,
				createdAt: { $gt: since },
			}),
		]);
		if (emailFailures >= loginFailureLimit || ipFailures >= loginFailureLimit) {
			throw new AuthError("RATE_LIMITED", 429);
		}
	}

	private loginKeys(email: string, ip: string) {
		return {
			emailKey: hashRateLimitValue(email, this.#rateLimitSecret),
			ipKey: hashRateLimitValue(ip, this.#rateLimitSecret),
		};
	}

	private assertCsrf(expectedHashes: string[], token: string): void {
		if (!expectedHashes.length || !token)
			throw new AuthError("CSRF_INVALID", 403);
		const actual = Buffer.from(hashToken(token), "hex");
		const valid = expectedHashes.some((hash) => {
			const expected = Buffer.from(hash, "hex");
			return (
				expected.length === actual.length && timingSafeEqual(expected, actual)
			);
		});
		if (!valid) {
			throw new AuthError("CSRF_INVALID", 403);
		}
	}

	private async revokeReplay(
		sessionId: Types.ObjectId,
		userId: Types.ObjectId,
		familyId: string,
	) {
		const now = this.#now();
		await mongoose.connection.transaction(async (session) => {
			const revoked = await RefreshSession.updateOne(
				{ _id: sessionId, revokedAt: { $exists: false } },
				{
					$set: {
						revokedAt: now,
						revocationReason: "refresh_replay",
						csrfTokenHashes: [],
					},
				},
			).session(session);
			if (revoked.modifiedCount !== 1) return;
			await AuditEvent.create(
				[
					{
						type: "REFRESH_REPLAY_DETECTED",
						subjectUserId: userId,
						metadata: { sessionFamilyId: familyId },
					},
				],
				{ session },
			);
		});
	}

	private deriveKey(secret: string, context: string): Uint8Array {
		return createHash("sha256").update(`${context}:${secret}`).digest();
	}
}
