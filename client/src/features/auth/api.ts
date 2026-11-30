import { postJson } from "@/lib/http";

export interface EmailRegistrationRequest {
	name: string;
	email: string;
	password: string;
	confirmPassword: string;
	locale: "en" | "fa";
}

export function registerEmail(input: EmailRegistrationRequest) {
	return postJson<{ status: "check_email" }>(
		"/api/v1/auth/register/email",
		input,
	);
}

export function resendVerification(email: string) {
	return postJson<{ status: "accepted" }>("/api/v1/auth/email/resend", {
		email,
	});
}

export function verifyEmail(token: string) {
	return postJson<{ status: "awaiting_admin" }>("/api/v1/auth/email/verify", {
		token,
	});
}
