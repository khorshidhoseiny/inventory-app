import {
	healthPath,
	healthyResponse,
	isHealthyResponse,
} from "@inventory/shared";
export async function fetchHealth(
	signal?: AbortSignal,
): Promise<typeof healthyResponse> {
	const response = await fetch(healthPath, { signal });
	if (!response.ok) throw new Error("SERVICE_UNAVAILABLE");
	const data: unknown = await response.json();
	if (!isHealthyResponse(data)) throw new Error("INVALID_RESPONSE");
	return healthyResponse;
}

export class ApiError extends Error {
	constructor(readonly code: string) {
		super(code);
		this.name = "ApiError";
	}
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
	const response = await fetch(path, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	const payload = (await response.json()) as {
		data?: T;
		error?: { code?: string };
	};
	if (!response.ok || !payload.data) {
		throw new ApiError(payload.error?.code ?? "INTERNAL_ERROR");
	}
	return payload.data;
}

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
	return postJson<{ status: "awaiting_admin" }>(
		"/api/v1/auth/email/verify",
		{ token },
	);
}
