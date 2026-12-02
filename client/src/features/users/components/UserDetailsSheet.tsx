import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/http";
import { useUserDetailsQuery } from "../hooks/useUserQueries";
import { ReviewNotificationPanel } from "./ReviewNotificationPanel";
import { ReadError } from "./ReadStates";
import { LastLogin, UserDate } from "./UserDates";
import { UserAvatar } from "./UserIdentity";
import { EmailVerification, UserStatus } from "./UserStatus";

function Detail({ label, children }: { label: string; children: ReactNode }) {
	return <div className="grid grid-cols-1 gap-1 border-b py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="min-w-0 break-words text-sm font-medium sm:text-end">{children}</dd></div>;
}

function DetailsSkeleton() {
	const { t } = useTranslation("adminUsers");
	return <div aria-busy="true" className="space-y-4"><p role="status" className="sr-only">{t("loadingDetails")}</p><div className="flex flex-col items-center gap-2"><Skeleton className="size-16 rounded-full" /><Skeleton className="h-5 w-32" /><Skeleton className="h-4 w-40" /></div>{Array.from({ length: 7 }, (_, i) => <div className="flex items-center justify-between gap-2 border-b py-3" key={i}><Skeleton className="h-4 w-24" /><Skeleton className="h-4 w-28" /></div>)}</div>;
}

export function UserDetailsSheet({ actorId, id, onClose, now, restoreFocus }: { actorId: string; id: string; onClose: () => void; now: number; restoreFocus: () => void }) {
	const { t, i18n } = useTranslation("adminUsers");
	const { data: user, isPending, isError, error, refetch } = useUserDetailsQuery(actorId, id);
	return <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
		<SheetContent dir={i18n.dir()} onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }}>
			<div className="flex items-start justify-between gap-3"><div><SheetTitle className="text-lg font-bold">{t("details")}</SheetTitle><SheetDescription className="mt-1 text-sm text-muted-foreground">{t("detailsDescription")}</SheetDescription></div><SheetClose asChild><Button aria-label={t("close")} className="inline-flex size-9 shrink-0 items-center justify-center border-transparent p-0"><X aria-hidden="true" className="size-4" /></Button></SheetClose></div>
			{isError ? <ReadError error={error} message={error instanceof ApiError && error.status === 404 ? t("missingUser") : t("detailsError")} onRetry={() => void refetch()} /> : isPending || !user ? <DetailsSkeleton /> : <>
				<div className="flex flex-col items-center gap-2 border-b py-4 text-center"><UserAvatar name={user.name} large /><p dir="auto" className="max-w-full break-words text-lg font-bold">{user.name}</p><p dir="ltr" className="max-w-full break-all text-sm text-muted-foreground">{user.email}</p><UserStatus user={user} /></div>
				<dl><Detail label={t("name")}><span dir="auto">{user.name}</span></Detail><Detail label={t("email")}><span dir="ltr" className="break-all">{user.email}</span></Detail><Detail label={t("role")}>{t(`roleLabel.${user.role}`)}</Detail><Detail label={t("status")}><UserStatus user={user} /></Detail><Detail label={t("verification")}><EmailVerification verified={Boolean(user.emailVerifiedAt)} />{user.emailVerifiedAt && <div className="mt-1 text-xs text-muted-foreground"><UserDate value={user.emailVerifiedAt} withTime /></div>}</Detail><Detail label={t("language")}>{t(`languageLabel.${user.preferredLanguage}`)}</Detail><Detail label={t("createdAt")}><UserDate value={user.createdAt} withTime /></Detail><Detail label={t("lastLoginAt")}><LastLogin value={user.lastLoginAt} now={now} /></Detail></dl>
				<ReviewNotificationPanel actorId={actorId} id={id} />
			</>}
		</SheetContent>
	</Sheet>;
}
