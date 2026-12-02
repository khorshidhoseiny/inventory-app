import type { AdminUser, AdminUserQuery, UserPageSize, UserSort } from "@inventory/shared";
import { createColumnHelper, getCoreRowModel, useReactTable, type PaginationState, type SortingState } from "@tanstack/react-table";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { LastLogin, UserDate } from "../components/UserDates";
import { UserIdentity } from "../components/UserIdentity";
import { UserRowActions } from "../components/UserRowActions";
import { EmailVerification, UserStatus } from "../components/UserStatus";

import type { OpenUserAction } from "./useUserActionDialog";
import type { UserTab } from "./userFilters";

const column = createColumnHelper<AdminUser>();
const emptyRows: AdminUser[] = [];

interface UsersTableOptions {
	actorId: string;
	tab: UserTab;
	onAction: OpenUserAction;
	query: AdminUserQuery;
	data?: AdminUser[];
	total: number;
	now: number;
	stale: boolean;
	onChange: (patch: Partial<AdminUserQuery>, replace?: boolean) => void;
	onDetails: (id: string, trigger: HTMLButtonElement | null) => void;
}

export function useUsersTable({ actorId, tab, onAction, query, data, total, now, stale, onChange, onDetails }: UsersTableOptions) {
	const { t } = useTranslation("adminUsers");
	const columns = useMemo(() => [
		column.accessor("name", { header: t("name"), cell: ({ row }) => <UserIdentity user={row.original} self={row.original.id === actorId} /> }),
		column.accessor("role", { header: t("role"), enableSorting: false, cell: ({ getValue }) => <span className="font-medium">{t(`roleLabel.${getValue()}`)}</span> }),
		column.accessor("status", { header: t("status"), enableSorting: false, cell: ({ row }) => <UserStatus user={row.original} /> }),
		column.accessor("emailVerifiedAt", { header: t("verification"), enableSorting: false, cell: ({ getValue }) => <EmailVerification verified={Boolean(getValue())} /> }),
		column.accessor("createdAt", { header: t("createdAt"), cell: ({ getValue }) => <UserDate value={getValue()} /> }),
		column.accessor("lastLoginAt", { header: t("lastLoginAt"), enableSorting: false, cell: ({ getValue }) => <LastLogin value={getValue()} now={now} /> }),
		column.display({ id: "actions", header: t("actions"), enableSorting: false, cell: ({ row }) => <UserRowActions actorId={actorId} user={row.original} disabled={stale} tab={tab} onAction={onAction} onDetails={onDetails} /> }),
	], [actorId, now, onDetails, onAction, stale, t, tab]);
	const sorting: SortingState = [{ id: query.sortBy, desc: query.sortDir === "desc" }];
	const pagination: PaginationState = { pageIndex: query.page - 1, pageSize: query.limit };
	const table = useReactTable({
		data: data ?? emptyRows,
		columns,
		getCoreRowModel: getCoreRowModel(),
		getRowId: (row) => row.id,
		manualPagination: true,
		manualSorting: true,
		manualFiltering: true,
		rowCount: total,
		enableSortingRemoval: false,
		enableMultiSort: false,
		state: { sorting, pagination },
		onSortingChange: (updater) => {
			const [sort] = typeof updater === "function" ? updater(sorting) : updater;
			if (sort && (sort.id === "name" || sort.id === "createdAt")) onChange({ sortBy: sort.id as UserSort, sortDir: sort.desc ? "desc" : "asc", page: 1 });
		},
		onPaginationChange: (updater) => {
			const next = typeof updater === "function" ? updater(pagination) : updater;
			onChange({ page: next.pageSize !== pagination.pageSize ? 1 : next.pageIndex + 1, limit: next.pageSize as UserPageSize });
		},
	});
	return { table, columnCount: columns.length };
}
