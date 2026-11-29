import "./i18n";
import "./styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, NavLink, Outlet, Route, Routes } from "react-router";
import { useTranslation } from "react-i18next";
import {
	QueryClient,
	QueryClientProvider,
	useQuery,
} from "@tanstack/react-query";

import { RegisterPage } from "./auth/RegisterPage";
import { RegistrationStatusPage } from "./auth/RegistrationStatusPage";
import { VerifyEmailPage } from "./auth/VerifyEmailPage";
import { Button } from "./components/ui/button";
import { fetchHealth } from "./lib/api";

function Overview() {
	const { t } = useTranslation();
	const query = useQuery({
		queryKey: ["health"],
		queryFn: ({ signal }) => fetchHealth(signal),
		retry: false,
	});
	return (
		<>
			<h1>{t("overview")}</h1>
			<section className="mt-6 rounded-xl border p-5">
				<h2>{t("health")}</h2>
				<p role="status" className="my-2 font-medium">
					{t(query.isPending ? "wait" : query.isError ? "failure" : "ok")}
				</p>
				{query.isError && <Button onClick={() => query.refetch()}>{t("retry")}</Button>}
			</section>
		</>
	);
}

function ActiveAccountRoute({ active }: { active: boolean }) {
	const { t } = useTranslation();
	return active ? <Outlet /> : <><h1>{t("restricted")}</h1><p>{t("details")}</p></>;
}

function ApplicationShell() {
	const { t } = useTranslation();
	return (
		<div className="mx-auto max-w-6xl md:flex">
			<nav aria-label={t("nav")} className="flex gap-1 border-b p-4 md:w-48 md:flex-col md:border-b-0 md:border-e">
				<NavLink to="/" end>{t("overview")}</NavLink>
				<NavLink to="/stock">{t("stock")}</NavLink>
			</nav>
			<main className="min-h-80 flex-1 p-6 md:p-10 [&_h1]:mb-3 [&_h1]:text-3xl [&_h1]:font-semibold">
				<Routes>
					<Route path="/" element={<Overview />} />
					<Route element={<ActiveAccountRoute active={false} />}>
						<Route path="/stock" element={<h1>{t("stock")}</h1>} />
					</Route>
					<Route path="*" element={<h1>{t("missing")}</h1>} />
				</Routes>
			</main>
		</div>
	);
}

function App() {
	const { t, i18n } = useTranslation();
	const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
	useEffect(() => {
		document.documentElement.classList.toggle("dark", dark);
		localStorage.setItem("theme", dark ? "dark" : "light");
	}, [dark]);
	useEffect(() => { document.title = t("app"); }, [t]);
	return (
		<>
			<header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
				<strong className="text-xl">{t("app")}</strong>
				<div className="flex gap-2">
					<Button lang={i18n.language === "en" ? "fa" : "en"} onClick={() => i18n.changeLanguage(i18n.language === "en" ? "fa" : "en")}>
						{i18n.language === "en" ? "فارسی" : "English"}
					</Button>
					<Button onClick={() => setDark(!dark)}>{t(dark ? "light" : "dark")}</Button>
				</div>
			</header>
			<Routes>
				<Route path="/register" element={<RegisterPage />} />
				<Route path="/registration-status" element={<RegistrationStatusPage />} />
				<Route path="/verify-email" element={<VerifyEmailPage />} />
				<Route path="/login" element={<div className="auth-page"><h1>{t("login.comingSoon")}</h1></div>} />
				<Route path="/*" element={<ApplicationShell />} />
			</Routes>
		</>
	);
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(
	<QueryClientProvider client={new QueryClient()}>
		<BrowserRouter><App /></BrowserRouter>
	</QueryClientProvider>,
);
