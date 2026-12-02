import type { SessionUser } from "@inventory/shared";
import { ApiError } from "@/lib/http";
import { getCurrentUser, loadCsrfToken, refreshSession } from "../api";

export const refreshTimestampKey = "inventory-session-refreshed-at";
let fallbackRefresh: Promise<SessionUser> | undefined;

async function rotateSession() {
	await loadCsrfToken();
	const user = await refreshSession();
	localStorage.setItem(refreshTimestampKey, String(Date.now()));
	return user;
}

async function coordinatedRefresh() {
	const refresh = async () => {
		try {
			const user = await getCurrentUser();
			await loadCsrfToken();
			return user;
		} catch (error) {
			if (!(error instanceof ApiError && error.status === 401)) throw error;
			return rotateSession();
		}
	};
	if (navigator.locks)
		return navigator.locks.request("inventory-session-refresh", refresh);
	if (!fallbackRefresh)
		fallbackRefresh = refresh().finally(() => (fallbackRefresh = undefined));
	return fallbackRefresh;
}

export async function coordinatedScheduledRefresh() {
	const refresh = async () => {
		const refreshedAt = Number(localStorage.getItem(refreshTimestampKey) ?? 0);
		if (Date.now() - refreshedAt < 13 * 60 * 1_000) {
			const user = await getCurrentUser();
			await loadCsrfToken();
			return user;
		}
		return rotateSession();
	};
	if (navigator.locks)
		return navigator.locks.request("inventory-session-refresh", refresh);
	if (!fallbackRefresh)
		fallbackRefresh = refresh().finally(() => (fallbackRefresh = undefined));
	return fallbackRefresh;
}

export async function restoreSession(): Promise<SessionUser | null> {
	try {
		const user = await getCurrentUser();
		await loadCsrfToken();
		return user;
	} catch (error) {
		if (!(error instanceof ApiError && error.status === 401)) throw error;
		try {
			return await coordinatedRefresh();
		} catch (refreshError) {
			if (refreshError instanceof ApiError && refreshError.status === 401)
				return null;
			throw refreshError;
		}
	}
}
