import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Input } from "@/components/ui/input";
import type { UserActionSelection } from "../hooks/useUserActionDialog";
import { useUserActionForm } from "../hooks/useUserActionForm";

export function UserActionDialog({ actorId, selection, onClose, restoreFocus }: { actorId: string; selection: UserActionSelection; onClose: () => void; restoreFocus: () => void }) {
	const { t, i18n } = useTranslation("adminUsers");
	const { user, decision } = selection;
	const { register, errors, submit, isPending, isError, errorKey, needsPassword } = useUserActionForm(actorId, user.id, decision, onClose);
	return <ConfirmationDialog title={t(`reviewAction.${decision}`)} description={t(`reviewConfirm.${decision}`, { name: user.name })} dir={i18n.dir()} busy={isPending} onClose={onClose} restoreFocus={restoreFocus}>
		<p dir="ltr" className="mt-2 break-all text-sm font-medium">{user.email}</p>
		<form onSubmit={submit} className="mt-4 space-y-4">
			{decision === "reject" && <div className="space-y-1"><label htmlFor="review-reason" className="text-sm font-medium">{t("rejectReason")}</label><textarea id="review-reason" maxLength={500} rows={3} disabled={isPending} className="w-full rounded-md border border-input bg-background p-2 text-sm" {...register("reason", { maxLength: 500 })} /><p className="text-xs text-muted-foreground">{t("rejectReasonHint")}</p></div>}
			{needsPassword && <div className="space-y-1"><label htmlFor="review-password" className="text-sm font-medium">{t("reauthPassword")}</label><Input id="review-password" type="password" autoComplete="current-password" disabled={isPending} aria-invalid={Boolean(errors.password)} {...register("password", { required: needsPassword, maxLength: 128 })} />{errors.password && <p role="alert" className="text-xs text-destructive">{t("passwordRequired")}</p>}</div>}
			{isError && <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p>}
			<div className="flex flex-wrap justify-end gap-2"><Button disabled={isPending} onClick={onClose}>{t("cancel")}</Button><Button type="submit" variant="primary" disabled={isPending} className={["reject", "suspend", "demote", "revoke-sessions"].includes(decision) ? "border-destructive bg-destructive text-background enabled:hover:bg-destructive/90" : undefined}>{isPending ? t("savingReview") : t(`reviewAction.${decision}`)}</Button></div>
		</form>
	</ConfirmationDialog>;
}
