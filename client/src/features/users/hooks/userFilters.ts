import type { AdminUserQuery, UserPageSize } from "@inventory/shared";

export type UserTab = "users" | "review" | "invitations";
export type UserFilters = { tab: UserTab; query: AdminUserQuery };

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
	return allowed.find((item) => item === value);
}

export function readSearchInput(params: URLSearchParams) {
	return (params.get("search") ?? "").slice(0, 254);
}

export function readUserFilters(params: URLSearchParams): UserFilters {
	const tab = oneOf(params.get("tab"), ["users", "review", "invitations"] as const) ?? "users";
	const page = params.get("page") ?? "1";
	const limit = oneOf(params.get("limit"), ["10", "20", "50"] as const) ?? "10";
	return {
		tab,
		query: {
			search: readSearchInput(params).trim(),
			role: oneOf(params.get("role"), ["ADMIN", "STAFF"] as const),
			status: tab === "review" ? "pending" : oneOf(params.get("status"), ["pending", "active", "rejected", "suspended"] as const),
			verification: tab === "review" ? "verified" : oneOf(params.get("verification"), ["verified", "unverified"] as const),
			sortBy: oneOf(params.get("sortBy"), ["name", "createdAt"] as const) ?? "createdAt",
			sortDir: oneOf(params.get("sortDir"), ["asc", "desc"] as const) ?? "desc",
			page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
			limit: Number(limit) as UserPageSize,
		},
	};
}

export function writeUserFilters(tab: UserTab, query: Partial<AdminUserQuery> = {}) {
	const params = new URLSearchParams();
	if (tab !== "users") params.set("tab", tab);
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === "") continue;
		if ((key === "page" && value === 1) || (key === "limit" && value === 10) || (key === "sortBy" && value === "createdAt") || (key === "sortDir" && value === "desc")) continue;
		if (tab === "review" && (key === "status" || key === "verification")) continue;
		params.set(key, String(value));
	}
	return params;
}
