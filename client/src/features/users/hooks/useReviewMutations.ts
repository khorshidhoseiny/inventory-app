import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { retryReviewEmail } from "../api";
import { useAdminUserMutation } from "./useAdminUserMutation";

export function useRetryReviewEmailMutation(actorId: string, id: string) {
	const { t } = useTranslation("adminUsers");
	return useAdminUserMutation(actorId, (jobId: string) => retryReviewEmail(id, jobId), () => toast.success(t("retryQueued")));
}
