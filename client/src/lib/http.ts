export class ApiError extends Error {
	constructor(readonly code: string) {
		super(code);
		this.name = "ApiError";
	}
}

export async function postJson<T>(path: string, body: unknown): Promise<T> {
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
