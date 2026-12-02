import type { AdminUser } from "@inventory/shared";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function UserAvatar({ name, large = false }: { name: string; large?: boolean }) {
	const initials = name.trim().split(/\s+/u).slice(0, 2).map((part) => Array.from(part)[0] ?? "").join("");
	return <span aria-hidden="true" className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-medium text-primary", large ? "size-16 text-xl" : "size-9 text-sm")}>{initials || "?"}</span>;
}

export function UserIdentity({ user, self }: { user: AdminUser; self?: boolean }) {
	const { t } = useTranslation("adminUsers");
	return <div className="flex min-w-44 items-center gap-3">
		<UserAvatar name={user.name} />
		<div className="min-w-0">
			<div className="flex flex-wrap items-center gap-2"><span dir="auto" className="max-w-60 truncate font-medium" title={user.name}>{user.name}</span>{self && <Badge>{t("you")}</Badge>}</div>
			<span dir="ltr" className="block max-w-64 truncate text-start text-xs text-muted-foreground" title={user.email}>{user.email}</span>
		</div>
	</div>;
}
