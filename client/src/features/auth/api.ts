import type { SessionUser } from "@inventory/shared";
import { getJson, postJson, setCsrfToken } from "@/lib/http";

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

export interface EmailLoginRequest {
	email: string;
	password: string;
}

export async function loginEmail(input: EmailLoginRequest) {
	const result = await postJson<{ user: SessionUser }>(
		"/api/v1/auth/login/email",
		input,
	);
	await loadCsrfToken();
	return result.user;
}

export async function getCurrentUser(signal?: AbortSignal) {
	const result = await getJson<{ user: SessionUser }>(
		"/api/v1/auth/me",
		signal,
	);
	return result.user;
}

export async function loadCsrfToken() {
	const result = await getJson<{ csrfToken: string }>("/api/v1/auth/csrf");
	setCsrfToken(result.csrfToken);
	return result.csrfToken;
}

export async function refreshSession() {
	const result = await postJson<{ user: SessionUser }>(
		"/api/v1/auth/refresh",
		{},
		{ csrf: true },
	);
	setCsrfToken();
	await loadCsrfToken();
	return result.user;
}

export async function logout() {
	try {
		return await postJson<{ status: "signed_out" }>(
			"/api/v1/auth/logout",
			{},
			{ csrf: true },
		);
	} finally {
		setCsrfToken();
	}
}
