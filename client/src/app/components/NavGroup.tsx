import { NavLink } from "react-router";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { visibleNavigation } from "./navigation";

type Items = ReturnType<typeof visibleNavigation>;

export function NavGroup({ label, items, collapsed, onNavigate }: { label: string; items: Items; collapsed: boolean; onNavigate?: () => void }) {
	const { t } = useTranslation();
	if (!items.length) return null;
	return (
		<div className="space-y-1">
			<p className={cn("px-2 py-2 text-xs font-medium text-muted-foreground", collapsed && "sr-only")}>{label}</p>
			{items.map(({ to, label: key, icon: Icon }) => (
				<NavLink key={to} to={to} end={to === "/"} onClick={onNavigate} aria-label={t(key)} title={collapsed ? t(key) : undefined}
					className={({ isActive }) => cn("group relative flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground", collapsed && "justify-center px-0", isActive && "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary") }>
					<Icon className="size-5 shrink-0" aria-hidden="true" />
					<span className={collapsed ? "sr-only" : "truncate"}>{t(key)}</span>
				</NavLink>
			))}
		</div>
	);
}
