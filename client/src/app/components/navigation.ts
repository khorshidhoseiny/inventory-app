import { Boxes, LayoutDashboard, Users, type LucideIcon } from "lucide-react";

type NavigationItem = {
	to: string;
	label: string;
	icon: LucideIcon;
	adminOnly?: boolean;
};

// Only include routes that have shipped. Add /users in T-006B after its guard
// and real read API are available; future inventory routes follow their slices.
export const navigationItems: NavigationItem[] = [
	{ to: "/", label: "overview", icon: LayoutDashboard },
	{ to: "/stock", label: "stock", icon: Boxes },
];

export const usersNavigationItem: NavigationItem = {
	to: "/users", label: "shell.users", icon: Users, adminOnly: true,
};

export function visibleNavigation(role: "ADMIN" | "STAFF", items = navigationItems) {
	return items.filter((item) => !item.adminOnly || role === "ADMIN");
}
