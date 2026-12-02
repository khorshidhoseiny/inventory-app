import type { InvitationPage, InvitationPreview, SessionUser } from "@inventory/shared";
import { getJson, postJson, setCsrfToken } from "@/lib/http";
import { loadCsrfToken } from "@/features/auth/api";
import { adminUsersKey } from "@/lib/queryKeys";

export type InvitationAction = "revoke" | "replace" | "retry";
export type InviteInput = InvitationPreview;
export type AcceptInput = { token: string; password: string; confirmPassword: string };
export const invitationKeys = { list: (actorId: string, page: number, limit: number) => [...adminUsersKey, actorId, "invitations", page, limit] as const, preview: (locationKey: string) => ["invitation-preview", locationKey] as const };
export function fetchInvitations(page: number, limit: number, signal?: AbortSignal) {
	return getJson<InvitationPage>(`/api/v1/users/invitations?page=${page}&limit=${limit}`, signal);
}
export function inviteStaff(input: InviteInput) { return postJson<{ id: string }>("/api/v1/users", input, { csrf: true }); }
export function changeInvitation(id: string, action: InvitationAction) { return postJson<{ id: string }>(`/api/v1/users/invitations/${encodeURIComponent(id)}/${action}`, {}, { csrf: true }); }
export function previewInvitation(token: string, signal?: AbortSignal) { return postJson<InvitationPreview>("/api/v1/auth/invitations/preview", { token }, { signal }); }
export async function acceptInvitation(input: AcceptInput) {
	const result = await postJson<{ user: SessionUser }>("/api/v1/auth/invitations/accept", input);
	setCsrfToken();
	// The account and session are already committed; a failed CSRF fetch
	// must not report redemption as failed. Session restoration can refresh it.
	await loadCsrfToken().catch(() => undefined);
	return result.user;
}
