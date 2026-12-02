import type {
	AdminUser,
	AdminUserPage,
	AdminUserQuery,
	AdminUserSummary,
} from "@inventory/shared";
import type { Types } from "mongoose";
import { z } from "zod";
import { AuthError } from "../auth/session.js";
import { AuditEvent } from "../models/audit-event.js";
import { User } from "../models/user.js";

// Express query values must be scalar strings, not arrays or objects.
export const adminUserQuerySchema = z.object({
	search: z.string().trim().max(254).default(""),
	role: z.enum(["ADMIN", "STAFF"]).optional(),
	status: z.enum(["pending", "active", "rejected", "suspended"]).optional(),
	verification: z.enum(["verified", "unverified"]).optional(),
	sortBy: z.enum(["name", "createdAt"]).default("createdAt"),
	sortDir: z.enum(["asc", "desc"]).default("desc"),
	page: z.string().regex(/^[1-9]\d{0,5}$/).transform(Number).optional().transform((page) => page ?? 1),
	limit: z.enum(["10", "20", "50"]).default("10").transform((limit) => Number(limit) as 10 | 20 | 50),
}).strict();

export const userIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

// Both the database projection and DTO are allowlists. Passwords, Telegram
// IDs, approval actors, audit metadata and session data never enter the API.
const projection = "_id name email role status preferredLanguage emailVerifiedAt createdAt lastLoginAt";

type ReadRecord = Omit<AdminUser, "id" | "emailVerifiedAt" | "createdAt" | "lastLoginAt"> & {
	_id: Types.ObjectId;
	emailVerifiedAt?: Date | null;
	createdAt: Date;
	lastLoginAt?: Date | null;
};

export function escapeSearch(search: string) {
	return search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildUserFilter(query: AdminUserQuery) {
	const filter: Record<string, unknown> = {};
	if (query.role) filter.role = query.role;
	if (query.status) filter.status = query.status;
	if (query.verification) {
		filter.emailVerifiedAt = query.verification === "verified"
			? { $type: "date" }
			: { $not: { $type: "date" } };
	}
	if (query.search) {
		const literal = { $regex: escapeSearch(query.search), $options: "i" };
		filter.$or = [{ name: literal }, { email: literal }];
	}
	return filter;
}

async function toViews(records: ReadRecord[]): Promise<AdminUser[]> {
	// T-005 already records successful password sign-ins in immutable audits.
	// Resolve legacy accounts without a new lastLoginAt field from those audits;
	// never expose any audit metadata or invent an earlier login timestamp.
	const legacyIds = records.filter((record) => !record.lastLoginAt).map((record) => record._id);
	const legacy = legacyIds.length ? await AuditEvent.aggregate<{
		_id: Types.ObjectId;
		lastLoginAt: Date;
	}>([
		{ $match: { subjectUserId: { $in: legacyIds }, type: "USER_LOGIN" } },
		{ $group: { _id: "$subjectUserId", lastLoginAt: { $max: "$createdAt" } } },
	]) : [];
	const lastById = new Map(legacy.map((event) => [String(event._id), event.lastLoginAt]));
	return records.map((record) => ({
		id: String(record._id),
		name: record.name,
		email: record.email,
		role: record.role,
		status: record.status,
		preferredLanguage: record.preferredLanguage,
		emailVerifiedAt: record.emailVerifiedAt?.toISOString() ?? null,
		createdAt: record.createdAt.toISOString(),
		lastLoginAt: (record.lastLoginAt ?? lastById.get(String(record._id)))?.toISOString() ?? null,
	}));
}

export async function listAdminUsers(query: AdminUserQuery): Promise<AdminUserPage> {
	const filter = buildUserFilter(query);
	const direction = query.sortDir === "asc" ? 1 : -1;
	const find = User.find(filter).select(projection)
		.sort({ [query.sortBy]: direction, _id: direction })
		.skip((query.page - 1) * query.limit).limit(query.limit);
	if (query.sortBy === "name") find.collation({ locale: "en", strength: 2 });
	const [records, total] = await Promise.all([
		find.lean<ReadRecord[]>(),
		User.countDocuments(filter),
	]);
	return { items: await toViews(records), total, page: query.page, limit: query.limit };
}

export async function getAdminUser(id: string): Promise<AdminUser> {
	const record = await User.findById(id).select(projection).lean<ReadRecord>();
	if (!record) throw new AuthError("NOT_FOUND", 404);
	const [view] = await toViews([record]);
	return view;
}

export async function getAdminUserSummary(): Promise<AdminUserSummary> {
	const [summary] = await User.aggregate<AdminUserSummary & { _id: null }>([
		{ $group: {
			_id: null,
			total: { $sum: 1 },
			active: { $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] } },
			pendingReview: { $sum: { $cond: [{ $and: [
				{ $eq: ["$status", "pending"] },
				{ $eq: [{ $type: "$emailVerifiedAt" }, "date"] },
			] }, 1, 0] } },
			suspended: { $sum: { $cond: [{ $eq: ["$status", "suspended"] }, 1, 0] } },
		} },
	]);
	return {
		total: summary?.total ?? 0,
		active: summary?.active ?? 0,
		pendingReview: summary?.pendingReview ?? 0,
		suspended: summary?.suspended ?? 0,
	};
}
