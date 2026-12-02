export class ApiError extends Error {
	constructor(
		readonly code: string,
		readonly status: number,
		readonly fields?: Record<string, string>,
	) {
		super(code);
		this.name = "ApiError";
	}
}

let csrfToken: string | undefined;

export function setCsrfToken(token?: string) {
	csrfToken = token;
}

async function requestJson<T>(
	path: string,
	options: RequestInit = {},
	requireCsrf = false,
): Promise<T> {
	const headers = new Headers(options.headers);
	if (options.body) headers.set("Content-Type", "application/json");
	if (requireCsrf && csrfToken) headers.set("X-CSRF-Token", csrfToken);
	const response = await fetch(path, {
		credentials: "include",
		...options,
		headers,
	});
	const payload = (await response.json()) as {
		data?: T;
		error?: { code?: string; fields?: Record<string, string> };
	};
	if (!response.ok || !payload.data) {
		throw new ApiError(
			payload.error?.code ?? "INTERNAL_ERROR",
			response.status,
			payload.error?.fields,
		);
	}
	return payload.data;
}

export function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
	return requestJson(path, { signal });
}

export function postJson<T>(
	path: string,
	body: unknown,
	options: { csrf?: boolean; signal?: AbortSignal } = {},
): Promise<T> {
	return requestJson(
		path,
		{ method: "POST", body: JSON.stringify(body), signal: options.signal },
		options.csrf,
	);
}

export function patchJson<T>(path: string, body: unknown, options: { csrf?: boolean } = {}): Promise<T> {
	return requestJson(path, { method: "PATCH", body: JSON.stringify(body) }, options.csrf);
}
