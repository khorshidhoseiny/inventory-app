import type { AdminUser, AdminUserPage, AdminUserQuery, AdminUserSummary } from "@inventory/shared";
import { keepPreviousData } from "@tanstack/react-query";
import { adminUserKeys, fetchAdminUser, fetchAdminUsers, fetchAdminUserSummary } from "../api";
import { useAdminReadQuery } from "./useAdminReadQuery";
import { useDebouncedValue } from "@/lib/hooks/useDebouncedValue";

export function useUsersQuery(actorId: string, filters: AdminUserQuery) {
	const debouncedSearch = useDebouncedValue(filters.search, 300);
	const isDebouncing = debouncedSearch !== filters.search;
	const result = useAdminReadQuery<AdminUserPage>({
		queryKey: adminUserKeys.list(actorId, filters),
		queryFn: ({ signal }) => fetchAdminUsers(filters, signal),
		enabled: !isDebouncing,
		placeholderData: keepPreviousData,
	});
	return { ...result, isDebouncing };
}

export function useUserSummaryQuery(actorId: string) {
	return useAdminReadQuery<AdminUserSummary>({
		queryKey: adminUserKeys.summary(actorId),
		queryFn: ({ signal }) => fetchAdminUserSummary(signal),
	});
}

export function useUserDetailsQuery(actorId: string, id: string) {
	return useAdminReadQuery<AdminUser>({
		queryKey: adminUserKeys.detail(actorId, id),
		queryFn: ({ signal }) => fetchAdminUser(id, signal),
	});
}
