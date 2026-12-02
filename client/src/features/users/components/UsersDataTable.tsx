import type { AdminUserQuery } from "@inventory/shared";
import { flexRender } from "@tanstack/react-table";
import { ArrowDown, ArrowDownUp, ArrowUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCanonicalUserPage } from "../hooks/useCanonicalUserPage";
import { useUsersQuery } from "../hooks/useUserQueries";
import { useUsersTable } from "../hooks/useUsersTable";
import type { OpenUserAction } from "../hooks/useUserActionDialog";
import type { UserTab } from "../hooks/userFilters";
import { ReadError, UsersEmpty } from "./ReadStates";
import { UserFiltersBar } from "./UserFiltersBar";
import { UsersPagination } from "./UsersPagination";
import { UsersTableSkeleton } from "./UsersTableSkeleton";

interface UsersDataTableProps {
	actorId: string;
	onAction: OpenUserAction;
	query: AdminUserQuery;
	tab: UserTab;
	now: number;
	onChange: (patch: Partial<AdminUserQuery>, replace?: boolean) => void;
	onReset: () => void;
	searchInput: string;
	onDetails: (id: string, trigger: HTMLButtonElement | null) => void;
}

export function UsersDataTable({ actorId, query, tab, now, onChange, onReset, searchInput, onDetails, onAction }: UsersDataTableProps) {
	const { t } = useTranslation("adminUsers");
	const { data, isPending, isError, error, isFetching, isPlaceholderData, refetch, isDebouncing } = useUsersQuery(actorId, query);
	const stale = isPlaceholderData || isDebouncing;
	const correcting = useCanonicalUserPage(query, data, !stale && !isError && !isFetching, onChange);
	const busy = stale || correcting;
	const { table, columnCount } = useUsersTable({ actorId, tab, onAction, query, data: isError ? undefined : data?.items, total: data?.total ?? 0, now, stale: busy, onChange, onDetails });
	const filtered = Boolean(query.search || query.role || (tab === "users" && (query.status || query.verification)));
	return <section className="min-w-0 rounded-xl border bg-card text-card-foreground shadow-card" aria-label={t(tab === "review" ? "review" : "allUsers")}>
		<UserFiltersBar query={query} tab={tab} onChange={onChange} onReset={onReset} searchInput={searchInput} />
		{tab === "review" && <p className="px-4 pb-3 text-sm text-muted-foreground">{t("reviewHint")}</p>}
		{isError && !isDebouncing ? <div className="p-4 pt-0"><ReadError error={error} message={t("error")} onRetry={() => void refetch()} /></div> : <>
			<div className="border-y bg-muted/30" aria-busy={isFetching || busy}>
				{busy && <p role="status" className="border-b px-4 py-2 text-xs text-muted-foreground">{t("updating")}</p>}
				<div>
					<Table containerLabel={t(tab === "review" ? "review" : "allUsers")} className="min-w-[950px]" aria-label={t(tab === "review" ? "review" : "allUsers")}>
						<TableHeader>{table.getHeaderGroups().map((group) => <TableRow className="hover:bg-transparent" key={group.id}>{group.headers.map((header) => {
							const sorted = header.column.getIsSorted();
							const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowDownUp;
							return <TableHead scope="col" key={header.id} aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}>
								{header.isPlaceholder ? null : header.column.getCanSort() ? <button type="button" className="inline-flex items-center gap-1.5 rounded-sm py-1.5 text-start hover:text-foreground" aria-label={t("sort", { field: t(header.column.id) })} onClick={header.column.getToggleSortingHandler()}>{flexRender(header.column.columnDef.header, header.getContext())}<Icon aria-hidden="true" className="size-3.5" /></button> : flexRender(header.column.columnDef.header, header.getContext())}
							</TableHead>;
						})}</TableRow>)}</TableHeader>
						{isPending || !data ? <UsersTableSkeleton rows={query.limit} /> : <TableBody className="bg-card">
							{table.getRowModel().rows.length ? table.getRowModel().rows.map((row) => <TableRow key={row.id}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>) : <TableRow className="hover:bg-transparent"><TableCell colSpan={columnCount}><UsersEmpty review={tab === "review"} filtered={filtered} /></TableCell></TableRow>}
						</TableBody>}
					</Table>
				</div>
			</div>
			<UsersPagination page={query.page} limit={query.limit} data={data} busy={!data || busy} onPage={(page) => table.setPageIndex(page - 1)} onLimit={(limit) => table.setPageSize(limit)} />
		</>}
	</section>;
}
