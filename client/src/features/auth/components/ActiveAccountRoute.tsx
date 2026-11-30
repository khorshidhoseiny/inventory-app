import { Outlet } from "react-router";
import { useTranslation } from "react-i18next";
export function ActiveAccountRoute({ active }: { active: boolean }) {
	const { t } = useTranslation();
	return active ? (
		<Outlet />
	) : (
		<>
			<h1>{t("restricted")}</h1>
			<p>{t("details")}</p>
		</>
	);
}
