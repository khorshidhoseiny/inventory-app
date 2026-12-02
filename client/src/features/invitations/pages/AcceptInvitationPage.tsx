import type { InvitationPreview } from "@inventory/shared";
import { ApiError } from "@/lib/http";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RegistrationField } from "@/features/auth/components/RegistrationField";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useInvitationPreviewQuery } from "../hooks/useInvitationQueries";
import { useAcceptInvitationForm } from "../hooks/useInvitationForms";

function AcceptForm({ data, token }: { data: InvitationPreview; token: string }) {
	const { t } = useTranslation("invitations");
	const { register, errors, submit, isPending, isError, errorKey } = useAcceptInvitationForm(token);
	return <form onSubmit={submit} className="space-y-3">
		<label className="block text-sm">{t("name")}<input readOnly value={data.name} className="mt-1 w-full rounded-md border bg-muted p-2" /></label>
		<label className="block text-sm">{t("email")}<input readOnly value={data.email} dir="ltr" className="mt-1 w-full rounded-md border bg-muted p-2" /></label>
		<RegistrationField label={t("password")} type="password" autoComplete="new-password" registration={register("password")} errorKey={errors.password?.message} />
		<RegistrationField label={t("confirmPassword")} type="password" autoComplete="new-password" registration={register("confirmPassword")} errorKey={errors.confirmPassword?.message} />
		{isError && <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p>}
		<Button type="submit" variant="primary" className="w-full" disabled={isPending}>{t(isPending ? "saving" : "accept")}</Button>
	</form>;
}
export function AcceptInvitationPage() {
	const { t } = useTranslation("invitations");
	const { data, isPending, isError, error, refetch, token, valid, locationKey } = useInvitationPreviewQuery();
	const auth = useAuth();
	return <div className="auth-page"><Card aria-labelledby="invitation-title"><h1 id="invitation-title" className="mb-4 text-2xl font-bold">{t("accept")}</h1>
		{!valid || (error instanceof ApiError && error.code === "INVITATION_UNAVAILABLE") ? <p role="alert">{t("errors.INVITATION_UNAVAILABLE")}</p> : isError ? <div role="alert" className="space-y-3"><p>{t("errors.generic")}</p><Button onClick={() => void refetch()}>{t("tryAgain")}</Button></div> : isPending || auth.isPending ? <div aria-busy="true" className="space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div> : auth.user ? <div className="space-y-3"><p>{t("signOutFirst")}</p><Button disabled={auth.isLoggingOut} onClick={() => { void auth.logout().catch(() => undefined); }}>{t("signOut")}</Button></div> : data && <AcceptForm key={locationKey} data={data} token={token} />}
		<p className="mt-4 text-sm"><Link className="text-primary" to="/login">{t("signIn")}</Link></p>
	</Card></div>;
}
