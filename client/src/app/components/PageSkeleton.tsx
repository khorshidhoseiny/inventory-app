import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui/skeleton";

export function PageSkeleton() {
	const { t } = useTranslation();
	return (
		<div aria-busy="true" className="space-y-6 p-6 md:p-8">
			<p role="status" className="sr-only">{t("sessionLoading")}</p>
			<div className="space-y-3">
				<Skeleton className="h-8 w-48 max-w-full" />
				<Skeleton className="h-4 w-72 max-w-full" />
			</div>
			<div className="space-y-4 rounded-xl border bg-card p-5">
				<Skeleton className="h-5 w-36" />
				{[1, 2, 3].map((row) => <Skeleton key={row} className="h-10 w-full" />)}
			</div>
		</div>
	);
}
