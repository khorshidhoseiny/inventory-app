import { useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import { navigationItems } from "./navigation";

export function PageBreadcrumb() {
	const { t } = useTranslation();
	const { pathname } = useLocation();
	const item = navigationItems.find(({ to }) => pathname === to || (to !== "/" && pathname.startsWith(`${to}/`)));
	return (
		<div aria-label={t("shell.breadcrumb")} className="flex min-w-0 items-center gap-2 text-sm">
			<span className="hidden text-muted-foreground sm:inline">{t("shell.workspace")}</span>
			<span className="hidden text-muted-foreground sm:inline" aria-hidden="true">/</span>
			<span aria-current="page" className="truncate font-medium">{t(item?.label ?? "missing")}</span>
		</div>
	);
}
