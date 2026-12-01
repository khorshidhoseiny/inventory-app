import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { AppSidebar } from "./AppSidebar";

// Native modal dialog provides focus trapping, Escape and focus restoration.
// This is an offline-compatible Sheet adapter, not the Radix shadcn Sheet.
export function MobileSidebar({
	open,
	onClose,
}: {
	open: boolean;
	onClose: () => void;
}) {
	const { t } = useTranslation();
	const dialog = useRef<HTMLDialogElement>(null);
	useEffect(() => {
		const element = dialog.current;
		if (!element) return;
		if (open && !element.open) element.showModal();
		if (!open && element.open) element.close();
	}, [open]);
	useEffect(() => {
		const desktop = window.matchMedia("(min-width: 48rem)");
		function resize(event: MediaQueryListEvent) {
			if (event.matches) onClose();
		}
		desktop.addEventListener("change", resize);
		return () => desktop.removeEventListener("change", resize);
	}, [onClose]);
	return (
		<dialog
			id="mobile-sidebar"
			ref={dialog}
			aria-label={t("nav")}
			onCancel={(event) => {
				event.preventDefault();
				onClose();
			}}
			onClose={onClose}
			className="fixed inset-y-0 start-0 end-auto m-0 h-dvh max-h-none w-72 max-w-[calc(100vw-2rem)] border-e bg-card p-0 text-card-foreground backdrop:bg-background/70"
		>
			{open && (
				<div className="flex h-full min-h-0 flex-col">
					<div className="flex items-center justify-end p-2">
						<Button
							aria-label={t("shell.closeNavigation")}
							onClick={onClose}
							className="inline-flex size-9 items-center justify-center p-0"
						>
							<X aria-hidden="true" className="size-4" />
						</Button>
					</div>
					<AppSidebar className="w-full flex-1" onNavigate={onClose} />
				</div>
			)}
		</dialog>
	);
}
