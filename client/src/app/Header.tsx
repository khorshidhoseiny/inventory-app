import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { ThemeSwitcher } from "./components/ThemeSwitcher";

export function Header() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const { user, logout, isLoggingOut } = useAuth();
	return (
		<header className="flex flex-wrap items-center justify-between gap-3 border-b bg-card px-5 py-4">
			<strong className="text-xl">{t("app")}</strong>
			<div className="flex gap-2">
				{user ? <Button disabled={isLoggingOut} onClick={() => void logout().catch(() => undefined)}>{t(isLoggingOut ? "signingOut" : "signOut")}</Button> : location.pathname !== "/login" ? <Button variant="primary" onClick={() => navigate("/login")}>{t("signIn")}</Button> : null}
				<LanguageSwitcher />
				<ThemeSwitcher />
			</div>
		</header>
	);
}
