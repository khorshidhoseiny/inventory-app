import type { ReviewNotification } from "@inventory/shared";
import { adminUserKeys, fetchReviewNotification } from "../api";
import { useAdminReadQuery } from "./useAdminReadQuery";

export function useReviewNotificationQuery(actorId: string, id: string) {
	return useAdminReadQuery<ReviewNotification | null>({
		queryKey: adminUserKeys.notification(actorId, id),
		queryFn: ({ signal }) => fetchReviewNotification(id, signal),
		refetchInterval: (query) => {
			const status = query.state.data?.status;
			return status === "pending" || status === "processing" ? 5_000 : false;
		},
	});
}
