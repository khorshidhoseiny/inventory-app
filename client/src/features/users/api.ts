import type { AccountActionResult, UserManagementAction, AdminUser, AdminUserPage, AdminUserQuery, AdminUserSummary, ReviewDecision, ReviewNotification, UserStatus } from "@inventory/shared";
import { getJson, patchJson, postJson } from "@/lib/http";
import { adminUsersKey } from "@/lib/queryKeys";

export { adminUsersKey };
export const adminUserKeys = {
	list: (actorId: string, query: AdminUserQuery) => [...adminUsersKey, actorId, "list", query] as const,
	summary: (actorId: string) => [...adminUsersKey, actorId, "summary"] as const,
	notification: (actorId: string, id: string) => [...adminUsersKey, actorId, "notification", id] as const,
	detail: (actorId: string, id: string) => [...adminUsersKey, actorId, "detail", id] as const,
};

export function fetchAdminUsers(query: AdminUserQuery, signal?: AbortSignal) {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(query)) {
		if (value !== undefined && value !== "") params.set(key, String(value));
	}
	return getJson<AdminUserPage>(`/api/v1/users?${params}`, signal);
}

export function fetchAdminUserSummary(signal?: AbortSignal) {
	return getJson<AdminUserSummary>("/api/v1/users/summary", signal);
}

export async function fetchAdminUser(id: string, signal?: AbortSignal) {
	return (await getJson<{ user: AdminUser }>(`/api/v1/users/${encodeURIComponent(id)}`, signal)).user;
}

export function submitReview(id: string, decision: ReviewDecision, input: { reason?: string; password?: string }) {
	return postJson<{ status: UserStatus }>(`/api/v1/users/${encodeURIComponent(id)}/${decision}`, input, { csrf: true });
}

export async function fetchReviewNotification(id: string, signal?: AbortSignal) {
	return (await getJson<{ notification: ReviewNotification | null }>(`/api/v1/users/${encodeURIComponent(id)}/review-notification`, signal)).notification;
}

export function retryReviewEmail(id: string, jobId: string) {
	return postJson<{ status: "pending" }>(`/api/v1/users/${encodeURIComponent(id)}/review-notification/retry`, { jobId }, { csrf: true });
}

export function submitUserAction(id: string, action: UserManagementAction, input: { reason?: string; password?: string }) {
	if (action === "approve" || action === "reject" || action === "reopen") return submitReview(id, action, input);
	const body = input.password ? { password: input.password } : {};
	const path = `/api/v1/users/${encodeURIComponent(id)}`;
	if (action === "promote" || action === "demote") return patchJson<AccountActionResult>(`${path}/role`, { ...body, role: action === "promote" ? "ADMIN" : "STAFF" }, { csrf: true });
	return postJson<AccountActionResult>(`${path}/${action}`, body, { csrf: true });
}
