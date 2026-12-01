import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "@/features/auth/hooks/useAuth";
export function Header() {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const { user, logout, isLoggingOut } = useAuth();
	const [dark, setDark] = useState(
		() => localStorage.getItem("theme") === "dark",
	);
	useEffect(() => {
		document.documentElement.classList.toggle("dark", dark);
		localStorage.setItem("theme", dark ? "dark" : "light");
	}, [dark]);
	useEffect(() => {
		document.title = t("app");
	}, [t]);
	return (
		<header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-5 py-4">
			<strong className="text-xl">{t("app")}</strong>
			<div className="flex gap-2">
				{user ? (
					<Button disabled={isLoggingOut} onClick={() => void logout()}>
						{t(isLoggingOut ? "signingOut" : "signOut")}
					</Button>
				) : location.pathname !== "/login" ? (
					<Button variant="primary" onClick={() => navigate("/login")}>
						{t("signIn")}
					</Button>
				) : null}
				<Button
					lang={i18n.language === "en" ? "fa" : "en"}
					onClick={() =>
						i18n.changeLanguage(i18n.language === "en" ? "fa" : "en")
					}
				>
					{i18n.language === "en" ? "فارسی" : "English"}
				</Button>
				<Button onClick={() => setDark(!dark)}>
					{t(dark ? "light" : "dark")}
				</Button>
			</div>
		</header>
	);
}
