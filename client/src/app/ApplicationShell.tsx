import { useCallback, useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Header } from "./Header";
import { AppHeader } from "./components/AppHeader";
import { AppSidebar } from "./components/AppSidebar";
import { MobileSidebar } from "./components/MobileSidebar";
import { PageSkeleton } from "./components/PageSkeleton";

const sidebarKey = "inventory-sidebar-collapsed";

function AuthenticatedShell() {
	const [collapsed, setCollapsed] = useState(
		() => localStorage.getItem(sidebarKey) === "true",
	);
	const [mobileOpen, setMobileOpen] = useState(false);
	const closeMobile = useCallback(() => setMobileOpen(false), []);
	function toggleSidebar() {
		const next = !collapsed;
		setCollapsed(next);
		localStorage.setItem(sidebarKey, String(next));
	}
	return (
		<div className="flex h-dvh min-h-0 overflow-hidden bg-background">
			<div id="desktop-sidebar" className="hidden shrink-0 border-e md:block">
				<AppSidebar collapsed={collapsed} />
			</div>
			<MobileSidebar open={mobileOpen} onClose={closeMobile} />
			<div className="flex min-w-0 flex-1 flex-col">
				<AppHeader
					collapsed={collapsed}
					onToggle={toggleSidebar}
					mobileOpen={mobileOpen}
					onOpenMobile={() => setMobileOpen(true)}
				/>
				<main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
					<Outlet />
				</main>
			</div>
		</div>
	);
}

export function ApplicationShell() {
	const { t } = useTranslation();
	const { user, isPending } = useAuth();
	if (isPending) {
		return (
			<>
				<Header />
				<main><PageSkeleton /></main>
			</>
		);
	}
	if (user?.status === "active") return <AuthenticatedShell />;
	return (
		<>
			<Header />
			<div className="mx-auto max-w-6xl md:flex">
				<nav
					aria-label={t("nav")}
					className="flex gap-1 border-b p-4 md:w-48 md:flex-col md:border-b-0 md:border-e"
				>
					<NavLink to="/" end>{t("overview")}</NavLink>
				</nav>
				<main className="min-h-80 flex-1 p-6 md:p-10">
					<Outlet />
				</main>
			</div>
		</>
	);
}
