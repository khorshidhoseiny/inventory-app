import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function LanguageSwitcher() {
	const { i18n } = useTranslation();
	const next = i18n.language === "en" ? "fa" : "en";
	return (
		<Button lang={next} onClick={() => void i18n.changeLanguage(next)}>
			{next === "fa" ? "فارسی" : "English"}
		</Button>
	);
}
