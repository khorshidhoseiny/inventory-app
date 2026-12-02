import type { AdminUser, UserManagementAction } from "@inventory/shared";
import { useCallback } from "react";
import { useDialogSelection } from "@/lib/hooks/useDialogSelection";

export type UserActionSelection = { user: AdminUser; decision: UserManagementAction };
export type OpenUserAction = (user: AdminUser, decision: UserManagementAction, trigger: HTMLElement | null) => void;

export function useUserActionDialog() {
	const dialog = useDialogSelection<UserActionSelection>();
	const select = dialog.open;
	const open = useCallback<OpenUserAction>((user, decision, trigger) => select({ user, decision }, trigger), [select]);
	return { ...dialog, open };
}
