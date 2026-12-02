import type { SessionUser } from "@inventory/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { loginEmail, logout as logoutRequest } from "../api";
import { refreshTimestampKey } from "./sessionLifecycle";
import { clearAdminCache } from "./useSessionQuery";
import { sessionKey } from "@/lib/queryKeys";

export type Publish = (message: "signed-in" | "signed-out") => void;

export function useEstablishSessionMutation<TVariables>(mutationFn: (input: TVariables) => Promise<SessionUser>, publish: Publish, onEstablished?: (user: SessionUser) => void) {
	const client = useQueryClient();
	return useMutation({
		mutationFn,
		retry: false,
		gcTime: 0,
		onSuccess: async (user) => {
			await client.cancelQueries({ queryKey: sessionKey, exact: true });
			clearAdminCache(client);
			localStorage.setItem(refreshTimestampKey, String(Date.now()));
			client.setQueryData(sessionKey, user);
			publish("signed-in");
			onEstablished?.(user);
		},
	});
}

export function useLoginMutation(publish: Publish) {
	return useEstablishSessionMutation(loginEmail, publish);
}

export function useLogoutMutation(publish: Publish) {
	const client = useQueryClient();
	return useMutation({
		mutationFn: logoutRequest,
		onSettled: async () => {
			await client.cancelQueries({ queryKey: sessionKey, exact: true });
			clearAdminCache(client);
			localStorage.removeItem(refreshTimestampKey);
			client.setQueryData(sessionKey, null);
			publish("signed-out");
		},
	});
}
