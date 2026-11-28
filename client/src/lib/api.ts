export async function fetchHealth(
	signal?: AbortSignal,
): Promise<{ status: "ok" }> {
	const response = await fetch("/api/v1/health", { signal });
	if (!response.ok) throw new Error("SERVICE_UNAVAILABLE");
	const data: unknown = await response.json();
	if (
		typeof data !== "object" ||
		data === null ||
		!("status" in data) ||
		data.status !== "ok"
	)
		throw new Error("INVALID_RESPONSE");
	return { status: "ok" };
}
