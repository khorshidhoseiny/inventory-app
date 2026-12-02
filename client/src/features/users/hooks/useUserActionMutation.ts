import type { UserManagementAction } from "@inventory/shared";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { submitUserAction } from "../api";
import { useAdminUserMutation } from "./useAdminUserMutation";

export function useUserActionMutation(actorId: string, id: string, decision: UserManagementAction, onDone: () => void) {
	const { t } = useTranslation("adminUsers");
	return useAdminUserMutation(actorId, (input: { password?: string; reason?: string }) => submitUserAction(id, decision, input), () => {
		toast.success(t(`reviewSuccess.${decision}`));
		onDone();
	});
}
