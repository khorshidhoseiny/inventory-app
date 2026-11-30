import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
export function Header() {
	const { t, i18n } = useTranslation();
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
