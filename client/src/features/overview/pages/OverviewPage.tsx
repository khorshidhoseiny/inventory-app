import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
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
			<h1>{t("overview")}</h1>
			<section className="mt-6 rounded-xl border bg-card p-5 text-card-foreground shadow-card">
				<h2>{t("health")}</h2>
				<p role="status" className="my-2 font-medium">
					{t(query.isPending ? "wait" : query.isError ? "failure" : "ok")}
				</p>
				{query.isError && (
					<Button onClick={() => query.refetch()}>{t("retry")}</Button>
				)}
			</section>
		</>
	);
}
