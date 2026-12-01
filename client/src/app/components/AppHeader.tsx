import { PanelLeft, PanelRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { PageBreadcrumb } from "./PageBreadcrumb";

interface AppHeaderProps {
	collapsed: boolean;
	onToggle: () => void;
	mobileOpen: boolean;
	onOpenMobile: () => void;
}

export function AppHeader({
	collapsed,
	onToggle,
	mobileOpen,
	onOpenMobile,
}: AppHeaderProps) {
	const { t, i18n } = useTranslation();
	const Icon = i18n.dir() === "rtl" ? PanelRight : PanelLeft;
	return (
		<header className="flex shrink-0 items-center justify-between gap-2 border-b bg-card px-3 py-3 md:px-6">
			<div className="flex min-w-0 items-center gap-3">
				<Button
					className="hidden size-10 items-center justify-center p-0 md:inline-flex"
					aria-label={t(collapsed ? "shell.expandSidebar" : "shell.collapseSidebar")}
					aria-expanded={!collapsed}
					aria-controls="desktop-sidebar"
					onClick={onToggle}
				>
					<Icon className="size-5" aria-hidden="true" />
				</Button>
				<Button
					className="inline-flex size-10 items-center justify-center p-0 md:hidden"
					aria-label={t("shell.openNavigation")}
					aria-expanded={mobileOpen}
					aria-controls="mobile-sidebar"
					aria-haspopup="dialog"
					onClick={onOpenMobile}
				>
					<Icon className="size-5" aria-hidden="true" />
				</Button>
				<PageBreadcrumb />
			</div>
			<div className="flex shrink-0 items-center gap-2">
				<LanguageSwitcher />
				<ThemeSwitcher />
			</div>
		</header>
	);
}
