import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAdminUserMutation } from "@/features/users/hooks/useAdminUserMutation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useEstablishSessionMutation } from "@/features/auth/hooks/useSessionMutations";
import { acceptInvitation, changeInvitation, inviteStaff, type InvitationAction } from "../api";

export function useCreateInvitationMutation(actorId: string, onDone: () => void) {
	const { t } = useTranslation("invitations");
	return useAdminUserMutation(actorId, inviteStaff, () => { toast.success(t("queued")); onDone(); });
}
export function useChangeInvitationMutation(actorId: string, id: string, action: InvitationAction, onDone: () => void) {
	const { t } = useTranslation("invitations");
	return useAdminUserMutation(actorId, () => changeInvitation(id, action), () => { toast.success(t(`success.${action}`)); onDone(); });
}
const noop = () => {};
export function useAcceptInvitationMutation() {
	const { publishSession } = useAuth();
	const navigate = useNavigate();
	const { i18n } = useTranslation();
	return useEstablishSessionMutation(acceptInvitation, publishSession ?? noop, (user) => { void i18n.changeLanguage(user.preferredLanguage); navigate("/", { replace: true }); });
}
