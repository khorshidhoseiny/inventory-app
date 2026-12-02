import type { AdminUser, UserManagementAction } from "@inventory/shared";

/** UI eligibility only; the server is authoritative for every transition. */
export function availableUserActions(user: AdminUser, actorId: string): UserManagementAction[] {
	if (user.id === actorId) return [];
	if (user.role === "STAFF" && user.emailVerifiedAt && user.status === "pending") return ["approve", "reject"];
	if (user.role === "STAFF" && user.emailVerifiedAt && user.status === "rejected") return ["reopen"];
	const actions: UserManagementAction[] = [];
	if (user.status === "active" || user.status === "suspended") {
		if (user.role === "ADMIN") actions.push("demote");
		else if (user.status === "active" && user.emailVerifiedAt) actions.push("promote");
		actions.push(user.status === "active" ? "suspend" : "reactivate", "revoke-sessions");
	}
	return actions;
}
