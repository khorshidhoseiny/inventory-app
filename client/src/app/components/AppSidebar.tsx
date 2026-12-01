import { Boxes } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { cn } from "@/lib/utils";
import { NavGroup } from "./NavGroup";
import { visibleNavigation } from "./navigation";
import { UserMenu } from "./UserMenu";

export function AppSidebar({ collapsed = false, onNavigate, className }: { collapsed?: boolean; onNavigate?: () => void; className?: string }) {
	const { t } = useTranslation();
	const { user } = useAuth();
	if (!user) return null;
	const items = visibleNavigation(user.role);
	return (
		<aside className={cn("flex h-full min-h-0 flex-col gap-5 bg-card p-3 text-card-foreground", collapsed ? "w-16" : "w-64", className)}>
			<div className={cn("flex items-center gap-3 px-2 py-2", collapsed && "justify-center px-0")}>
				<span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"><Boxes className="size-5" aria-hidden="true" /></span>
				<span className={cn("min-w-0 truncate text-lg font-bold", collapsed && "sr-only")}>{t("app")}</span>
			</div>
			<nav aria-label={t("nav")} className="app-sidebar-nav min-h-0 flex-1 space-y-5 overflow-y-auto">
				<NavGroup label={t("shell.workspace")} items={items.filter((item) => !item.adminOnly)} collapsed={collapsed} onNavigate={onNavigate} />
				<NavGroup label={t("shell.administration")} items={items.filter((item) => item.adminOnly)} collapsed={collapsed} onNavigate={onNavigate} />
			</nav>
			<UserMenu collapsed={collapsed} />
		</aside>
	);
}
