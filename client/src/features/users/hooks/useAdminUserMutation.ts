import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/http";
import { adminUsersKey, sessionKey } from "@/lib/queryKeys";
import type { SessionUser } from "@inventory/shared";

/** Common mutation policy for user management. Never retry a state-changing request automatically. */
export function useAdminUserMutation<TData, TVariables>(actorId: string, mutationFn: (variables: TVariables) => Promise<TData>, onSuccess?: (data: TData) => void) {
	const client = useQueryClient();
	return useMutation({
		mutationFn,
		retry: false,
		gcTime: 0,
		onSuccess: async (data) => {
			const current = client.getQueryData<SessionUser | null>(sessionKey);
			if (current?.id !== actorId || current.role !== "ADMIN") return;
			await client.invalidateQueries({ queryKey: [...adminUsersKey, actorId] });
			const after = client.getQueryData<SessionUser | null>(sessionKey);
			if (after?.id === actorId && after.role === "ADMIN") onSuccess?.(data);
		},
		onError: (error) => {
			if (error instanceof ApiError && (error.status === 401 || error.code === "FORBIDDEN" || error.code === "CSRF_INVALID")) {
				void client.invalidateQueries({ queryKey: sessionKey, exact: true });
			}
			// A disconnected response may follow a committed write. Re-read on conflict or uncertain outcome.
			if (!(error instanceof ApiError) || error.status === 409 || error.status >= 500) {
				void client.invalidateQueries({ queryKey: [...adminUsersKey, actorId] });
			}
		},
	});
}
