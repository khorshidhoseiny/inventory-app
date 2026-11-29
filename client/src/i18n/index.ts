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
			auth: { email: "Email", telegram: "Telegram" },
			register: {
				title: "Create an account",
				name: "Name",
				email: "Email",
				password: "Password",
				confirmPassword: "Confirm password",
				passwordHint: "Use 12–128 characters. Spaces and Unicode are allowed.",
				submit: "Create account",
				submitting: "Creating account…",
				hasAccount: "Already have an account?",
				signIn: "Sign in",
			},
			validation: {
				nameRequired: "Enter your name.",
				nameTooLong: "Name must be 100 characters or fewer.",
				emailInvalid: "Enter a valid email address.",
				passwordLength: "Password must contain 12–128 characters.",
				passwordMismatch: "Passwords do not match.",
			},
			registrationStatus: {
				title: "Check your email",
				description: "We sent a verification link if this registration is eligible.",
				resend: "Send another link",
				accepted: "If eligible, a new verification link will arrive shortly.",
				back: "Back to registration",
			},
			verify: {
				loadingTitle: "Verifying your email",
				loading: "Please wait…",
				successTitle: "Email verified",
				awaitingAdmin: "Your request is awaiting Admin approval.",
				errorTitle: "This link cannot be used",
				signIn: "Back to sign in",
			},
			login: { comingSoon: "Sign in will be available in the next milestone." },
			api: {
				VALIDATION_ERROR: "Review the form fields and try again.",
				RATE_LIMITED: "Too many requests. Please try again later.",
				EMAIL_ALREADY_REGISTERED: "This email is already registered.",
				VERIFICATION_INVALID: "This verification link is invalid or was replaced.",
				VERIFICATION_ALREADY_USED: "This verification link has already been used.",
				VERIFICATION_EXPIRED: "This verification link has expired.",
				INTERNAL_ERROR: "Something went wrong. Please try again.",
			},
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
			auth: { email: "ایمیل", telegram: "تلگرام" },
			register: {
				title: "ایجاد حساب کاربری",
				name: "نام",
				email: "ایمیل",
				password: "رمز عبور",
				confirmPassword: "تکرار رمز عبور",
				passwordHint: "از ۱۲ تا ۱۲۸ نویسه استفاده کنید. فاصله و نویسه‌های فارسی مجازند.",
				submit: "ایجاد حساب",
				submitting: "در حال ایجاد حساب…",
				hasAccount: "قبلاً حساب ساخته‌اید؟",
				signIn: "ورود",
			},
			validation: {
				nameRequired: "نام خود را وارد کنید.",
				nameTooLong: "نام باید حداکثر ۱۰۰ نویسه باشد.",
				emailInvalid: "یک ایمیل معتبر وارد کنید.",
				passwordLength: "رمز عبور باید بین ۱۲ تا ۱۲۸ نویسه باشد.",
				passwordMismatch: "رمزهای عبور یکسان نیستند.",
			},
			registrationStatus: {
				title: "ایمیل خود را بررسی کنید",
				description: "اگر این ثبت‌نام واجد شرایط باشد، لینک تأیید ارسال شده است.",
				resend: "ارسال دوباره لینک",
				accepted: "در صورت واجد شرایط بودن، لینک جدید به‌زودی ارسال می‌شود.",
				back: "بازگشت به ثبت‌نام",
			},
			verify: {
				loadingTitle: "در حال تأیید ایمیل",
				loading: "لطفاً صبر کنید…",
				successTitle: "ایمیل تأیید شد",
				awaitingAdmin: "درخواست شما در انتظار تأیید ادمین است.",
				errorTitle: "این لینک قابل استفاده نیست",
				signIn: "بازگشت به ورود",
			},
			login: { comingSoon: "ورود در مرحلهٔ بعدی در دسترس قرار می‌گیرد." },
			api: {
				VALIDATION_ERROR: "فیلدهای فرم را بررسی و دوباره تلاش کنید.",
				RATE_LIMITED: "تعداد درخواست‌ها بیش از حد است. بعداً دوباره تلاش کنید.",
				EMAIL_ALREADY_REGISTERED: "این ایمیل قبلاً ثبت شده است.",
				VERIFICATION_INVALID: "لینک تأیید نامعتبر است یا با لینک جدید جایگزین شده است.",
				VERIFICATION_ALREADY_USED: "این لینک تأیید قبلاً استفاده شده است.",
				VERIFICATION_EXPIRED: "اعتبار این لینک تأیید تمام شده است.",
				INTERNAL_ERROR: "خطایی رخ داد. دوباره تلاش کنید.",
			},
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
