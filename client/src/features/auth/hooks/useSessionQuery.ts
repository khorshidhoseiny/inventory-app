import type { SessionUser } from "@inventory/shared";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { adminUsersKey, sessionKey } from "@/lib/queryKeys";
import { restoreSession } from "./sessionLifecycle";


export function clearAdminCache(client: QueryClient) {
	client.removeQueries({ queryKey: adminUsersKey });
}

/** Purge privileged cache before publishing a changed or unauthorized identity. */
export function prepareSession(client: QueryClient, user: SessionUser | null) {
	const previous = client.getQueryData<SessionUser | null>(sessionKey);
	if (!user || user.role !== "ADMIN" || user.status !== "active" || previous?.id !== user.id) {
		clearAdminCache(client);
	}
	return user;
}

export function useSessionQuery() {
	const client = useQueryClient();
	return useQuery({
		queryKey: sessionKey,
		queryFn: async ({ signal }) => {
			const user = await restoreSession();
			if (!signal.aborted) prepareSession(client, user);
			return user;
		},
		retry: false,
		staleTime: 30_000,
		refetchOnWindowFocus: true,
	});
}
