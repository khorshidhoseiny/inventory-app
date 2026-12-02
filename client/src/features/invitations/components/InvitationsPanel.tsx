import type { StaffInvitationView, UserPageSize } from "@inventory/shared";
import { flexRender } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useDialogSelection } from "@/lib/hooks/useDialogSelection";
import { ReadError } from "@/features/users/components/ReadStates";
import { UsersPagination } from "@/features/users/components/UsersPagination";
import { useInvitationsQuery } from "../hooks/useInvitationQueries";
import { useInvitationsTable } from "../hooks/useInvitationsTable";
import type { InvitationAction } from "../api";
import { InvitationActionDialog } from "./InvitationDialogs";

export function InvitationsPanel({ actorId, page, limit, onPage, onLimit }: { actorId: string; page: number; limit: UserPageSize; onPage: (page: number) => void; onLimit: (limit: UserPageSize) => void }) {
	const { t } = useTranslation("invitations");
	const { data, isPending, isError, error, isFetching, refetch } = useInvitationsQuery(actorId, page, limit);
	const action = useDialogSelection<{ record: StaffInvitationView; action: InvitationAction }>();
	const table = useInvitationsTable(isError ? undefined : data?.items, action.open);
	return <section aria-label={t("title")} className="min-w-0 rounded-xl border bg-card text-card-foreground shadow-card">
		<div className="p-4"><h2 className="font-bold">{t("title")}</h2><p className="text-sm text-muted-foreground">{t("hint")}</p></div>
		<div ref={action.anchor} tabIndex={-1} aria-busy={isFetching}>
			{isError ? <ReadError error={error} message={t("errors.generic")} onRetry={() => void refetch()} /> : <Table containerLabel={t("title")} className="min-w-[850px]"><TableHeader>{table.getHeaderGroups().map((group) => <TableRow key={group.id}>{group.headers.map((header) => <TableHead key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</TableHead>)}</TableRow>)}</TableHeader><TableBody>
			{isPending ? Array.from({ length: Math.min(limit, 10) }, (_, index) => <TableRow key={index}>{table.getAllColumns().map((col) => <TableCell key={col.id}><Skeleton className="h-5 w-20" /></TableCell>)}</TableRow>) : table.getRowModel().rows.length ? table.getRowModel().rows.map((row) => <TableRow key={row.id}>{row.getVisibleCells().map((cell) => <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>)}</TableRow>) : <TableRow><TableCell colSpan={table.getAllColumns().length} className="py-12 text-center text-muted-foreground">{t("empty")}</TableCell></TableRow>}
			</TableBody></Table>}
		</div>
		{!isError && <UsersPagination page={page} limit={limit} data={data} busy={isPending} onPage={onPage} onLimit={onLimit} />}
		{action.selection && <InvitationActionDialog actorId={actorId} selection={action.selection} onClose={action.close} restoreFocus={action.restoreFocus} />}
	</section>;
}
