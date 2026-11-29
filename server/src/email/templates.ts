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
