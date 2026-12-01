export const passwordPolicy = Object.freeze({ minLength: 12, maxLength: 128 });

export interface SessionUser {
	id: string;
	name: string;
	email: string;
	role: "ADMIN" | "STAFF";
	status: "active";
	preferredLanguage: "en" | "fa";
}

export const healthPath = "/api/v1/health";
export const healthyResponse = Object.freeze({ status: "ok" } as const);

export function isHealthyResponse(
	value: unknown,
): value is typeof healthyResponse {
	return (
		typeof value === "object" &&
		value !== null &&
		"status" in value &&
		value.status === healthyResponse.status
	);
}
