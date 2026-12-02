import { useTranslation } from "react-i18next";

function dateLocale(language: string) {
	return language === "fa" ? "fa-IR" : "en-US";
}

export function UserDate({ value, withTime = false }: { value: string; withTime?: boolean }) {
	const { i18n } = useTranslation("adminUsers");
	const date = new Date(value);
	const text = new Intl.DateTimeFormat(dateLocale(i18n.language), { dateStyle: "medium", ...(withTime ? { timeStyle: "short" as const } : {}) }).format(date);
	return <time dateTime={value}>{text}</time>;
}

export function LastLogin({ value, now }: { value: string | null; now: number }) {
	const { t, i18n } = useTranslation("adminUsers");
	if (!value) return <span className="text-muted-foreground">{t("never")}</span>;
	const date = new Date(value);
	const delta = (date.getTime() - now) / 1000;
	const abs = Math.abs(delta);
	const [unit, divisor] = abs < 60 ? ["second", 1] as const : abs < 3600 ? ["minute", 60] as const : abs < 86400 ? ["hour", 3600] as const : ["day", 86400] as const;
	const relative = new Intl.RelativeTimeFormat(dateLocale(i18n.language), { numeric: "auto" }).format(Math.trunc(delta / divisor), unit);
	const exact = new Intl.DateTimeFormat(dateLocale(i18n.language), { dateStyle: "medium", timeStyle: "short" }).format(date);
	// Native hover tooltip and exact timestamp announced on keyboard focus.
	return <time tabIndex={0} dateTime={value} title={exact} aria-label={`${relative} — ${exact}`} className="rounded-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring">{relative}</time>;
}
