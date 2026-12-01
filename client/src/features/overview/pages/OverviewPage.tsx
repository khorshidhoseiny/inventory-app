import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/app/components/PageHeader";
import { Button } from "@/components/ui/button";
import { fetchHealth } from "../api";

export function OverviewPage() {
	const { t } = useTranslation();
	const query = useQuery({
		queryKey: ["health"],
		queryFn: ({ signal }) => fetchHealth(signal),
		retry: false,
	});
	return (
		<>
			<PageHeader title={t("overview")} />
			<section className="rounded-xl border bg-card p-5 text-card-foreground shadow-card">
				<h2>{t("health")}</h2>
				{query.isPending ? (
					<div aria-busy="true" className="my-2">
						<p role="status" className="sr-only">{t("wait")}</p>
						<Skeleton className="h-5 w-32" />
					</div>
				) : (
					<p role="status" className="my-2 font-medium">{t(query.isError ? "failure" : "ok")}</p>
				)}
				{query.isError && (
					<Button onClick={() => query.refetch()}>{t("retry")}</Button>
				)}
			</section>
		</>
	);
}
