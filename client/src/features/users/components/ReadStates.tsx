import { AlertCircle, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { isAccessError } from "../hooks/useAdminReadQuery";

export function ReadError({ error, message, onRetry }: { error: unknown; message: string; onRetry: () => void }) {
	const { t } = useTranslation("adminUsers");
	const forbidden = isAccessError(error);
	return <div role="alert" className="flex flex-col items-center gap-3 rounded-lg border bg-card p-6 text-center"><AlertCircle aria-hidden="true" className="size-6 text-destructive" /><p className="text-sm">{forbidden ? t("forbiddenDescription") : message}</p>{!forbidden && <Button onClick={onRetry}>{t("retry")}</Button>}</div>;
}

export function UsersEmpty({ review, filtered }: { review: boolean; filtered: boolean }) {
	const { t } = useTranslation("adminUsers");
	return <div className="flex min-h-52 flex-col items-center justify-center gap-2 p-6 text-center"><span className="rounded-lg bg-muted p-3"><SearchX aria-hidden="true" className="size-6 text-muted-foreground" /></span><h2 className="mt-1 font-medium">{t(review && !filtered ? "noReview" : "noUsers")}</h2><p className="text-sm text-muted-foreground">{t(review && !filtered ? "noReviewDescription" : "noUsersDescription")}</p></div>;
}
