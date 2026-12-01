import type { SessionUser } from "@inventory/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	createContext,
	useCallback,
	useEffect,
	useMemo,
	type ReactNode,
} from "react";
import { ApiError } from "@/lib/http";
import {
	getCurrentUser,
	loadCsrfToken,
	loginEmail,
	logout as logoutRequest,
	refreshSession,
	type EmailLoginRequest,
} from "../api";

const sessionKey = ["session"] as const;
const refreshTimestampKey = "inventory-session-refreshed-at";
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

async function coordinatedScheduledRefresh() {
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

async function restoreSession(): Promise<SessionUser | null> {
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

interface AuthContextValue {
	user: SessionUser | null;
	isPending: boolean;
	login: (input: EmailLoginRequest) => Promise<SessionUser>;
	logout: () => Promise<void>;
	isLoggingIn: boolean;
	isLoggingOut: boolean;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient();
	const session = useQuery({
		queryKey: sessionKey,
		queryFn: restoreSession,
		retry: false,
		staleTime: 30_000,
		refetchOnWindowFocus: true,
	});
	const channel = useMemo(
		() =>
			typeof BroadcastChannel === "undefined"
				? undefined
				: new BroadcastChannel("inventory-auth"),
		[],
	);
	useEffect(() => {
		if (!channel) return;
		channel.onmessage = () =>
			void queryClient.invalidateQueries({ queryKey: sessionKey });
		return () => channel.close();
	}, [channel, queryClient]);
	useEffect(() => {
		if (!session.data) return;
		const timer = window.setInterval(() => {
			const refreshedAt = Number(
				localStorage.getItem(refreshTimestampKey) ?? 0,
			);
			if (Date.now() - refreshedAt < 13 * 60 * 1_000) return;
			void coordinatedScheduledRefresh()
				.then((user) => {
					queryClient.setQueryData(sessionKey, user);
					channel?.postMessage("refreshed");
				})
				.catch(
					() => void queryClient.invalidateQueries({ queryKey: sessionKey }),
				);
		}, 60_000);
		return () => window.clearInterval(timer);
	}, [channel, queryClient, session.data]);

	const loginMutation = useMutation({
		mutationFn: loginEmail,
		onSuccess: (user) => {
			localStorage.setItem(refreshTimestampKey, String(Date.now()));
			queryClient.setQueryData(sessionKey, user);
			channel?.postMessage("signed-in");
		},
	});
	const logoutMutation = useMutation({
		mutationFn: logoutRequest,
		onSettled: () => {
			localStorage.removeItem(refreshTimestampKey);
			queryClient.setQueryData(sessionKey, null);
			channel?.postMessage("signed-out");
		},
	});
	const login = useCallback(
		(input: EmailLoginRequest) => loginMutation.mutateAsync(input),
		[loginMutation],
	);
	const logout = useCallback(async () => {
		await logoutMutation.mutateAsync();
	}, [logoutMutation]);

	return (
		<AuthContext.Provider
			value={{
				user: session.data ?? null,
				isPending: session.isPending,
				login,
				logout,
				isLoggingIn: loginMutation.isPending,
				isLoggingOut: logoutMutation.isPending,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}
