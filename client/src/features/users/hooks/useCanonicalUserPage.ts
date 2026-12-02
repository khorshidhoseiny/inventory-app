import type { AdminUserPage, AdminUserQuery } from "@inventory/shared";
import { useEffect } from "react";

export function useCanonicalUserPage(
	query: AdminUserQuery,
	data: AdminUserPage | undefined,
	settled: boolean,
	onChange: (patch: Partial<AdminUserQuery>, replace?: boolean) => void,
) {
	const lastPage = data ? Math.max(1, Math.ceil(data.total / query.limit)) : undefined;
	const correction = settled && data?.page === query.page && data.limit === query.limit && lastPage !== undefined && query.page > lastPage ? lastPage : undefined;
	useEffect(() => {
		// Reconcile a deep-linked page after an authoritative response; never
		// navigate based on placeholder data, an error, or an unsettled search.
		if (correction !== undefined) onChange({ page: correction }, true);
	}, [correction, onChange]);
	return correction !== undefined;
}
