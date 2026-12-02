import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useReviewNotificationQuery } from "../hooks/useReviewNotificationQuery";
import { useRetryReviewEmailMutation } from "../hooks/useReviewMutations";
import { ReadError } from "./ReadStates";

export function ReviewNotificationPanel({ actorId, id }: { actorId: string; id: string }) {
	const { t } = useTranslation("adminUsers");
	const { data, isPending, isError, error, refetch } = useReviewNotificationQuery(actorId, id);
	const { mutate, isPending: isRetrying, isError: retryError } = useRetryReviewEmailMutation(actorId, id);
	if (isPending) return <Skeleton className="h-12 w-full" />;
	if (isError) return <ReadError error={error} message={t("notificationError")} onRetry={() => void refetch()} />;
	if (!data) return null;
	return <section className="space-y-2 rounded-lg border p-3" aria-label={t("notification")}>
		<h3 className="text-sm font-bold">{t("notification")}</h3>
		<p className="text-sm">{t(`notificationKind.${data.kind}`)}</p>
		<p role="status" className="text-sm text-muted-foreground">{t(`deliveryStatus.${data.status}`)}</p>
		{data.status === "failed" && <Button disabled={isRetrying} onClick={() => mutate(data.id)}>{isRetrying ? t("savingReview") : t("retryEmail")}</Button>}
		{retryError && <p role="alert" className="text-sm text-destructive">{t("reviewError")}</p>}
	</section>;
}
