import type { EmailMessage } from "./sender.js";

export function verificationEmail(
	recipient: string,
	locale: "en" | "fa",
	verificationUrl: string,
): EmailMessage {
	if (locale === "fa") {
		return {
			to: recipient,
			subject: "تأیید ایمیل مدیریت انبار",
			text: `برای تأیید ایمیل خود این لینک را باز کنید: ${verificationUrl}`,
			html: `<div dir="rtl" lang="fa"><p>برای تأیید ایمیل خود روی لینک زیر بزنید:</p><p><a href="${verificationUrl}">تأیید ایمیل</a></p><p>این لینک ۲۴ ساعت اعتبار دارد.</p></div>`,
		};
	}

	return {
		to: recipient,
		subject: "Verify your Inventory email",
		text: `Verify your email by opening this link: ${verificationUrl}`,
		html: `<div dir="ltr" lang="en"><p>Verify your email using the link below:</p><p><a href="${verificationUrl}">Verify email</a></p><p>This link is valid for 24 hours.</p></div>`,
	};
}

export function reviewEmail(recipient: string, locale: "en" | "fa", approved: boolean, appBaseUrl: string): EmailMessage {
	const loginUrl = new URL("/login", appBaseUrl).toString();
	const subject = locale === "fa" ? (approved ? "حساب مدیریت انبار شما فعال شد" : "نتیجه درخواست دسترسی به انبار") : (approved ? "Your Inventory account is active" : "Inventory access request declined");
	const message = locale === "fa" ? (approved ? "درخواست شما تأیید شد. اکنون می‌توانید وارد حساب خود شوید." : "درخواست دسترسی شما پذیرفته نشد.") : (approved ? "Your application was approved. You can now sign in." : "Your access request was declined.");
	return { to: recipient, subject, text: approved ? `${message}\n${loginUrl}` : message,
		html: `<div dir="${locale === "fa" ? "rtl" : "ltr"}" lang="${locale}"><p>${message}</p>${approved ? `<p><a href="${loginUrl}">${locale === "fa" ? "ورود به حساب" : "Sign in"}</a></p>` : ""}</div>` };
}

export function accountEmail(recipient: string, locale: "en" | "fa", kind: import("@inventory/shared").AccountNotificationKind, appBaseUrl: string): EmailMessage {
	if (kind === "approved" || kind === "rejected") return reviewEmail(recipient, locale, kind === "approved", appBaseUrl);
	const messages = {
		promoted: { en: "Your Inventory role was changed to Admin. Previous sessions have been revoked.", fa: "نقش حساب انبار شما به مدیر تغییر یافت. نشست‌های قبلی باطل شدند." },
		demoted: { en: "Your Inventory role was changed to Staff. Previous sessions have been revoked.", fa: "نقش حساب انبار شما به کارمند تغییر یافت. نشست‌های قبلی باطل شدند." },
		suspended: { en: "Your Inventory account has been suspended. Previous sessions have been revoked.", fa: "حساب انبار شما تعلیق شد. نشست‌های قبلی باطل شدند." },
		reactivated: { en: "Your Inventory account has been reactivated. You can sign in again.", fa: "حساب انبار شما دوباره فعال شد. می‌توانید وارد شوید." },
	} as const;
	const message = messages[kind][locale];
	const subject = locale === "fa" ? "تغییر دسترسی حساب مدیریت انبار" : "Inventory account access changed";
	const link = kind === "reactivated" ? new URL("/login", appBaseUrl).toString() : null;
	return { to: recipient, subject, text: link ? `${message}\n${link}` : message, html: `<div dir="${locale === "fa" ? "rtl" : "ltr"}" lang="${locale}"><p>${message}</p>${link ? `<p><a href="${link}">${locale === "fa" ? "ورود به حساب" : "Sign in"}</a></p>` : ""}</div>` };
}

export function invitationEmail(recipient: string, locale: "en" | "fa", url: string): EmailMessage {
	const subject = locale === "fa" ? "دعوت به سامانه مدیریت انبار" : "Invitation to Inventory";
	const message = locale === "fa" ? "شما به عنوان کارمند دعوت شده‌اید. برای تعیین رمز عبور لینک زیر را باز کنید. این دعوت تا ۷۲ ساعت پس از ایجاد معتبر است." : "You have been invited as a Staff member. Open the link to set your password. The invitation expires 72 hours after creation.";
	return { to: recipient, subject, text: `${message}\n${url}`, html: `<div dir="${locale === "fa" ? "rtl" : "ltr"}" lang="${locale}"><p>${message}</p><p><a href="${url}">${locale === "fa" ? "پذیرش دعوت" : "Accept invitation"}</a></p></div>` };
}
