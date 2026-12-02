import type { AdminUserQuery, AdminUserSummary } from "@inventory/shared";
import { Clock, UserCheck, Users, UserX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatCard, StatCardSkeleton } from "@/components/ui/stat-card";
import type { UserTab } from "../hooks/userFilters";
import { ReadError } from "./ReadStates";

export type SummaryFilter = keyof AdminUserSummary;

export function UserStatistics({ summary, error, onRetry, tab, filters, onSelect }: {
	summary?: AdminUserSummary;
	error: Error | null;
	onRetry: () => void;
	tab: UserTab;
	filters: AdminUserQuery;
	onSelect: (value: SummaryFilter) => void;
}) {
	const { t, i18n } = useTranslation("adminUsers");
	const nf = new Intl.NumberFormat(i18n.language === "fa" ? "fa-IR" : "en-US");
	if (error) return <ReadError error={error} message={t("statsError")} onRetry={onRetry} />;
	if (!summary) return <div aria-busy="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"><p role="status" className="sr-only">{t("loadingStats")}</p>{Array.from({ length: 4 }, (_, i) => <StatCardSkeleton key={i} />)}</div>;
	const cards = [
		{ key: "total", icon: Users, pressed: tab === "users" && !filters.status && !filters.role && !filters.search && !filters.verification },
		{ key: "active", icon: UserCheck, pressed: tab === "users" && filters.status === "active" },
		{ key: "pendingReview", icon: Clock, pressed: tab === "review" },
		{ key: "suspended", icon: UserX, pressed: tab === "users" && filters.status === "suspended" },
	] as const;
	return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ key, icon: Icon, pressed }) => <StatCard key={key} title={t(key)} value={nf.format(summary[key])} pressed={pressed} icon={<Icon className="size-5" />} onClick={() => onSelect(key)} />)}</div>;
}
