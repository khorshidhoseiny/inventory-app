import type { SessionUser } from "@inventory/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { coordinatedScheduledRefresh, refreshTimestampKey } from "./sessionLifecycle";
import { clearAdminCache, prepareSession } from "./useSessionQuery";
import { sessionKey } from "@/lib/queryKeys";

type AuthMessage = "signed-in" | "signed-out" | "refreshed";

/** Browser subscriptions are real external effects; create and dispose them here. */
export function useSessionLifecycle(userId: string | undefined) {
	const client = useQueryClient();
	const channel = useRef<BroadcastChannel | null>(null);
	const generation = useRef(0);
	const publish = useCallback((message: AuthMessage) => {
		if (message !== "refreshed") generation.current++;
		channel.current?.postMessage(message);
	}, []);

	useEffect(() => {
		if (typeof BroadcastChannel === "undefined") return;
		const subscription = new BroadcastChannel("inventory-auth");
		channel.current = subscription;
		subscription.onmessage = (event) => {
			if (event.data === "signed-in" || event.data === "signed-out") {
				generation.current++;
				clearAdminCache(client);
				void client.resetQueries({ queryKey: sessionKey, exact: true });
				return;
			}
			if (event.data === "refreshed") void client.invalidateQueries({ queryKey: sessionKey, exact: true });
		};
		return () => {
			channel.current = null;
			subscription.close();
		};
	}, [client]);

	useEffect(() => {
		if (!userId) return;
		let disposed = false;
		let refreshing = false;
		const timer = window.setInterval(() => {
			const refreshedAt = Number(localStorage.getItem(refreshTimestampKey) ?? 0);
			if (refreshing || Date.now() - refreshedAt < 13 * 60 * 1_000) return;
			refreshing = true;
			const currentGeneration = generation.current;
			const isCurrent = () => !disposed && generation.current === currentGeneration && client.getQueryData<SessionUser | null>(sessionKey)?.id === userId;
			void coordinatedScheduledRefresh()
				.then((user) => {
					if (!isCurrent()) return;
					client.setQueryData(sessionKey, prepareSession(client, user));
					publish("refreshed");
				})
				.catch(() => {
					if (isCurrent()) void client.invalidateQueries({ queryKey: sessionKey, exact: true });
				})
				.finally(() => { refreshing = false; });
		}, 60_000);
		return () => {
			disposed = true;
			window.clearInterval(timer);
		};
	}, [client, publish, userId]);
	return publish;
}
