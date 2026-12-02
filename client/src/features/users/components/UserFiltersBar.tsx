import type { AdminUserQuery, UserRole, UserStatus, UserVerification } from "@inventory/shared";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { UserTab } from "../hooks/userFilters";

export const selectClass = "h-10 min-w-0 rounded-md border border-input bg-card px-3 text-sm text-card-foreground focus-visible:outline-2 focus-visible:outline-ring";

export function UserFiltersBar({ query, tab, onChange, onReset, searchInput }: {
	query: AdminUserQuery;
	tab: UserTab;
	onChange: (patch: Partial<AdminUserQuery>, replace?: boolean) => void;
	onReset: () => void;
	searchInput: string;
}) {
	const { t } = useTranslation("adminUsers");
	return <div className="flex flex-wrap items-center gap-2 p-4">
		<div className="relative min-w-44 flex-1">
			<Search aria-hidden="true" className="pointer-events-none absolute start-3 top-3 size-4 text-muted-foreground" />
			<Input className="h-10 ps-9 text-sm" type="search" value={searchInput} maxLength={254} placeholder={t("search")} aria-label={t("search")} onChange={(event) => onChange({ search: event.target.value, page: 1 }, true)} />
		</div>
		<select className={selectClass} aria-label={t("filterRole")} value={query.role ?? ""} onChange={(event) => onChange({ role: (event.target.value || undefined) as UserRole | undefined, page: 1 })}>
			<option value="">{t("allRoles")}</option><option value="ADMIN">{t("roleLabel.ADMIN")}</option><option value="STAFF">{t("roleLabel.STAFF")}</option>
		</select>
		{tab === "users" && <>
			<select className={selectClass} aria-label={t("filterStatus")} value={query.status ?? ""} onChange={(event) => onChange({ status: (event.target.value || undefined) as UserStatus | undefined, page: 1 })}>
				<option value="">{t("allStatuses")}</option>{(["active", "pending", "suspended", "rejected"] as const).map((status) => <option key={status} value={status}>{t(`statusLabel.${status}`)}</option>)}
			</select>
			<select className={selectClass} aria-label={t("filterVerification")} value={query.verification ?? ""} onChange={(event) => onChange({ verification: (event.target.value || undefined) as UserVerification | undefined, page: 1 })}>
				<option value="">{t("allVerification")}</option><option value="verified">{t("verified")}</option><option value="unverified">{t("unverified")}</option>
			</select>
		</>}
		<Button className="h-10" onClick={onReset}>{t("reset")}</Button>
	</div>;
}
