import { Check, Eye, MoreHorizontal, RotateCcw, X, Shield, ShieldOff, Ban, LogOut, UserCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AdminUser, UserManagementAction } from "@inventory/shared";
import type { OpenUserAction } from "../hooks/useUserActionDialog";
import type { UserTab } from "../hooks/userFilters";
import { useDropdownDialogTrigger } from "@/lib/hooks/useDropdownDialogTrigger";
import { availableUserActions } from "../userActions";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const icons = { approve: Check, reject: X, reopen: RotateCcw, promote: Shield, demote: ShieldOff, suspend: Ban, reactivate: UserCheck, "revoke-sessions": LogOut } satisfies Record<UserManagementAction, typeof Check>;

export function UserRowActions({ actorId, user, disabled, tab, onAction, onDetails }: { actorId: string; user: AdminUser; disabled: boolean; tab: UserTab; onAction: OpenUserAction; onDetails: (id: string, trigger: HTMLButtonElement | null) => void }) {
	const { t, i18n } = useTranslation("adminUsers");
	const { trigger, openDialog, onCloseAutoFocus } = useDropdownDialogTrigger();
	const actions = availableUserActions(user, actorId);
	const inline: UserManagementAction[] = tab === "review" ? actions.filter((action) => action === "approve" || action === "reject") : [];
	return <div className="flex items-center gap-1">
		{inline.map((action) => { const Icon = icons[action]; return <Button key={action} disabled={disabled} variant={action === "approve" ? "primary" : "outline"} className={action === "reject" ? "text-destructive" : undefined} onClick={(event) => onAction(user, action, event.currentTarget)}><Icon aria-hidden="true" className="me-1 inline size-4" />{t(`reviewAction.${action}`)}</Button>; })}
		<DropdownMenu dir={i18n.dir()} modal={false}>
			<DropdownMenuTrigger asChild><Button ref={trigger} disabled={disabled} className="inline-flex size-9 items-center justify-center border-transparent p-0" aria-label={t("rowActions", { name: user.name })}><MoreHorizontal aria-hidden="true" className="size-4" /></Button></DropdownMenuTrigger>
			<DropdownMenuContent align="end" onCloseAutoFocus={onCloseAutoFocus}>
				<DropdownMenuItem onSelect={() => openDialog((element) => onDetails(user.id, element))}><Eye aria-hidden="true" className="size-4" />{t("viewDetails")}</DropdownMenuItem>
				{actions.filter((action) => !inline.includes(action)).map((action) => { const Icon = icons[action]; return <DropdownMenuItem key={action} onSelect={() => openDialog((element) => onAction(user, action, element))}><Icon aria-hidden="true" className="size-4" />{t(`reviewAction.${action}`)}</DropdownMenuItem>; })}
			</DropdownMenuContent>
		</DropdownMenu>
	</div>;
}
