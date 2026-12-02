import { Boxes, LayoutDashboard, Users, type LucideIcon } from "lucide-react";

type NavigationItem = {
	to: string;
	label: string;
	icon: LucideIcon;
	adminOnly?: boolean;
};

export const usersNavigationItem: NavigationItem = {
	to: "/users",
	label: "shell.users",
	icon: Users,
	adminOnly: true,
};

// Only shipped routes appear in the sidebar.
export const navigationItems: NavigationItem[] = [
	{ to: "/", label: "overview", icon: LayoutDashboard },
	{ to: "/stock", label: "stock", icon: Boxes },
	usersNavigationItem,
];

export function visibleNavigation(role: "ADMIN" | "STAFF", items = navigationItems) {
	return items.filter((item) => !item.adminOnly || role === "ADMIN");
}
