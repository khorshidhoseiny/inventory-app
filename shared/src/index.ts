export const passwordPolicy = Object.freeze({ minLength: 12, maxLength: 128 });

export interface SessionUser {
	id: string;
	name: string;
	email: string;
	role: "ADMIN" | "STAFF";
	status: "active";
	preferredLanguage: "en" | "fa";
}

export const healthPath = "/api/v1/health";
export const healthyResponse = Object.freeze({ status: "ok" } as const);

export function isHealthyResponse(
	value: unknown,
): value is typeof healthyResponse {
	return (
		typeof value === "object" &&
		value !== null &&
		"status" in value &&
		value.status === healthyResponse.status
	);
}

// T-006B: the Admin read model is deliberately independent of SessionUser.
export type UserRole = SessionUser["role"];
export type UserStatus = "pending" | "active" | "rejected" | "suspended";
export type UserVerification = "verified" | "unverified";
export type UserSort = "name" | "createdAt";
export type UserSortDirection = "asc" | "desc";
export type UserPageSize = 10 | 20 | 50;

export interface AdminUserQuery {
	search: string;
	role?: UserRole;
	status?: UserStatus;
	verification?: UserVerification;
	sortBy: UserSort;
	sortDir: UserSortDirection;
	page: number;
	limit: UserPageSize;
}

export interface AdminUser {
	id: string;
	name: string;
	email: string;
	role: UserRole;
	status: UserStatus;
	preferredLanguage: SessionUser["preferredLanguage"];
	emailVerifiedAt: string | null;
	createdAt: string;
	lastLoginAt: string | null;
}

export interface AdminUserPage {
	items: AdminUser[];
	total: number;
	page: number;
	limit: UserPageSize;
}

export interface AdminUserSummary {
	total: number;
	active: number;
	pendingReview: number;
	suspended: number;
}

export type ReviewDecision = "approve" | "reject" | "reopen";
export type AccountAction = "promote" | "demote" | "suspend" | "reactivate" | "revoke-sessions";
export type UserManagementAction = ReviewDecision | AccountAction;
export type AccountNotificationKind = "approved" | "rejected" | "promoted" | "demoted" | "suspended" | "reactivated";
export interface AccountActionResult {
	status: UserStatus;
	role: UserRole;
	revokedSessions: number;
}
export interface ReviewNotification {
	id: string;
	kind: AccountNotificationKind;
	status: "pending" | "processing" | "sent" | "failed" | "cancelled";
	attempts: number;
	sentAt: string | null;
}

export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";
export interface StaffInvitationView {
	id: string;
	name: string;
	email: string;
	locale: "en" | "fa";
	status: InvitationStatus;
	deliveryStatus: ReviewNotification["status"];
	createdAt: string;
	expiresAt: string;
}
export interface InvitationPage { items: StaffInvitationView[]; total: number; page: number; limit: number }
export interface InvitationPreview { name: string; email: string; locale: "en" | "fa" }
