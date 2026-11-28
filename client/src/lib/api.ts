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
