import { NavLink, Outlet } from "react-router";
import { useTranslation } from "react-i18next";
export function ApplicationShell() {
	const { t } = useTranslation();
	return (
		<div className="mx-auto max-w-6xl md:flex">
			<nav
				aria-label={t("nav")}
				className="flex gap-1 border-b p-4 md:w-48 md:flex-col md:border-b-0 md:border-e"
			>
				<NavLink to="/" end>
					{t("overview")}
				</NavLink>
				<NavLink to="/stock">{t("stock")}</NavLink>
			</nav>
			<main className="min-h-80 flex-1 p-6 md:p-10 [&_h1]:mb-3 [&_h1]:text-3xl [&_h1]:font-semibold">
				<Outlet />
			</main>
		</div>
	);
}
