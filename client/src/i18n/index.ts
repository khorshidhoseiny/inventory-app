import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const resources = {
	en: {
		translation: {
			app: "Inventory",
			nav: "Navigation",
			overview: "Overview",
			stock: "Stock",
			health: "Service status",
			ok: "Connected",
			wait: "Checking connection…",
			failure: "Service unavailable",
			retry: "Try again",
			restricted: "Sign in required",
			details: "An active account is required to view stock.",
			dark: "Dark theme",
			light: "Light theme",
			missing: "Page not found",
		},
	},
	fa: {
		translation: {
			app: "مدیریت انبار",
			nav: "ناوبری",
			overview: "نمای کلی",
			stock: "موجودی",
			health: "وضعیت سرویس",
			ok: "متصل",
			wait: "در حال بررسی اتصال…",
			failure: "سرویس در دسترس نیست",
			retry: "تلاش دوباره",
			restricted: "ورود لازم است",
			details: "برای مشاهدهٔ موجودی به یک حساب فعال نیاز دارید.",
			dark: "پوستهٔ تیره",
			light: "پوستهٔ روشن",
			missing: "صفحه پیدا نشد",
		},
	},
};
i18n.on("languageChanged", (lang) => {
	document.documentElement.lang = lang;
	document.documentElement.dir = i18n.dir(lang);
	localStorage.setItem("language", lang);
});
await i18n
	.use(initReactI18next)
	.init({
		resources,
		lng: localStorage.getItem("language") === "fa" ? "fa" : "en",
		fallbackLng: "en",
		interpolation: { escapeValue: false },
	});
