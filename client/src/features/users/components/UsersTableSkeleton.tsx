import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui/skeleton";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";

export function UsersTableSkeleton({ rows }: { rows: number }) {
	const { t } = useTranslation("adminUsers");
	return <TableBody aria-busy="true">
		{Array.from({ length: rows }, (_, i) => <TableRow key={i}>
			<TableCell>{i === 0 && <span role="status" className="sr-only">{t("loading")}</span>}<div className="flex min-w-44 items-center gap-3"><Skeleton className="size-9 shrink-0 rounded-full" /><div className="space-y-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-36" /></div></div></TableCell>
			<TableCell><Skeleton className="h-4 w-12" /></TableCell><TableCell><Skeleton className="h-5 w-24 rounded-full" /></TableCell><TableCell><Skeleton className="h-4 w-20" /></TableCell><TableCell><Skeleton className="h-4 w-24" /></TableCell><TableCell><Skeleton className="h-4 w-24" /></TableCell><TableCell><Skeleton className="size-8" /></TableCell>
		</TableRow>)}
	</TableBody>;
}
