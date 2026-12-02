import { useMemo } from "react";
import { createColumnHelper, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type { StaffInvitationView } from "@inventory/shared";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserDate } from "@/features/users/components/UserDates";
import type { InvitationAction } from "../api";
import { invitationActions } from "../invitationActions";
const column = createColumnHelper<StaffInvitationView>();
const empty: StaffInvitationView[] = [];
export type OpenInvitationAction = (selection: { record: StaffInvitationView; action: InvitationAction }, element: HTMLElement) => void;
export function useInvitationsTable(data: StaffInvitationView[] | undefined, onAction: OpenInvitationAction) {
	const { t } = useTranslation("invitations");
	const columns = useMemo(() => [
		column.accessor("name", { header: t("name"), cell: ({ row }) => <div><p className="font-medium">{row.original.name}</p><p dir="ltr" className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{row.original.email}</p></div> }),
		column.accessor("locale", { header: t("language"), cell: ({ getValue }) => t(`languages.${getValue()}`) }),
		column.accessor("status", { header: t("status"), cell: ({ getValue }) => <Badge>{t(`statuses.${getValue()}`)}</Badge> }),
		column.accessor("deliveryStatus", { header: t("delivery"), cell: ({ getValue }) => <Badge>{t(`deliveries.${getValue()}`)}</Badge> }),
		column.accessor("createdAt", { header: t("created"), cell: ({ getValue }) => <UserDate value={getValue()} /> }),
		column.accessor("expiresAt", { header: t("expires"), cell: ({ getValue }) => <UserDate value={getValue()} /> }),
		column.display({ id: "actions", header: t("actions"), cell: ({ row }) => <div className="flex flex-wrap gap-1">{invitationActions(row.original).map((action) => <Button key={action} onClick={(event) => onAction({ record: row.original, action }, event.currentTarget)}>{t(`action.${action}`)}</Button>)}</div> }),
	], [t, onAction]);
	return useReactTable({ data: data ?? empty, columns, getCoreRowModel: getCoreRowModel(), getRowId: (row) => row.id, manualPagination: true });
}
