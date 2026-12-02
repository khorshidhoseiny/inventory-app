import type { AdminUserQuery, AdminUserSummary } from "@inventory/shared";
import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { readSearchInput, readUserFilters, type UserTab, writeUserFilters } from "./userFilters";

export function useUserFilters() {
	const [params, setParams] = useSearchParams();
	const { tab, query } = readUserFilters(params);
	const searchInput = readSearchInput(params);
	const update = useCallback((patch: Partial<AdminUserQuery>, replace = false) => {
		setParams((previous) => {
			const current = readUserFilters(previous);
			// Preserve the actual input (including trailing spaces) when another
			// filter changes. The API receives the normalized search value only.
			return writeUserFilters(current.tab, {
				...current.query,
				search: readSearchInput(previous),
				...patch,
			});
		}, { replace });
	}, [setParams]);
	const selectTab = useCallback((next: UserTab) => {
		setParams(writeUserFilters(next));
	}, [setParams]);
	const selectSummary = useCallback((filter: keyof AdminUserSummary) => {
		setParams(filter === "pendingReview" ? writeUserFilters("review") : writeUserFilters("users", { status: filter === "total" ? undefined : filter }));
	}, [setParams]);
	const reset = useCallback(() => setParams(writeUserFilters(tab)), [setParams, tab]);
	return { tab, query, searchInput, update, selectTab, selectSummary, reset };
}
