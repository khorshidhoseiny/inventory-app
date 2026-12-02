import { useTranslation } from "react-i18next";
import type { StaffInvitationView } from "@inventory/shared";
import { Button } from "@/components/ui/button";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { RegistrationField } from "@/features/auth/components/RegistrationField";
import { selectClass } from "@/features/users/components/UserFiltersBar";
import type { InvitationAction } from "../api";
import { invitationErrorKey, useInviteStaffForm } from "../hooks/useInvitationForms";
import { useChangeInvitationMutation } from "../hooks/useInvitationMutations";

type DialogProps = { actorId: string; onClose: () => void; restoreFocus: () => void };
export function InviteStaffDialog({ actorId, onClose, restoreFocus }: DialogProps) {
	const { t, i18n } = useTranslation("invitations");
	const { register, errors, submit, isPending, isError, errorKey } = useInviteStaffForm(actorId, onClose);
	return <ConfirmationDialog title={t("invite")} description={t("inviteHint")} dir={i18n.dir()} busy={isPending} onClose={onClose} restoreFocus={restoreFocus}>
		<form onSubmit={submit} className="mt-4 space-y-3">
			<RegistrationField label={t("name")} registration={register("name")} errorKey={errors.name?.message} />
			<RegistrationField label={t("email")} type="email" dir="ltr" registration={register("email")} errorKey={errors.email?.message} />
			<label className="block text-sm">{t("language")}<select className={`${selectClass} mt-1 w-full`} {...register("locale")}><option value="en">{t("languages.en")}</option><option value="fa">{t("languages.fa")}</option></select></label>
			{isError && <p role="alert" className="text-sm text-destructive">{t(errorKey)}</p>}
			<div className="flex justify-end gap-2"><Button disabled={isPending} onClick={onClose}>{t("cancel")}</Button><Button type="submit" variant="primary" disabled={isPending}>{t(isPending ? "saving" : "invite")}</Button></div>
		</form>
	</ConfirmationDialog>;
}
export function InvitationActionDialog({ actorId, selection, onClose, restoreFocus }: DialogProps & { selection: { record: StaffInvitationView; action: InvitationAction } }) {
	const { t, i18n } = useTranslation("invitations");
	const { record, action } = selection;
	const { mutate, isPending, isError, error } = useChangeInvitationMutation(actorId, record.id, action, onClose);
	return <ConfirmationDialog title={t(`action.${action}`)} description={t(`confirm.${action}`)} dir={i18n.dir()} busy={isPending} onClose={onClose} restoreFocus={restoreFocus}>
		<p dir="ltr" className="mt-3 break-all text-sm">{record.email}</p>
		{isError && <p role="alert" className="mt-3 text-sm text-destructive">{t(invitationErrorKey(error))}</p>}
		<div className="mt-4 flex justify-end gap-2"><Button disabled={isPending} onClick={onClose}>{t("cancel")}</Button><Button variant="primary" disabled={isPending} onClick={() => mutate(undefined)}>{t(isPending ? "saving" : `action.${action}`)}</Button></div>
	</ConfirmationDialog>;
}
