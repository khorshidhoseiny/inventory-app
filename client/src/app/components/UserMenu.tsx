import { ChevronUp, LogOut } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function UserMenu({ collapsed }: { collapsed: boolean }) {
	const { t } = useTranslation();
	const { user, logout, isLoggingOut } = useAuth();
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	const panelId = useId();
	useEffect(() => {
		if (!open) return;
		function handlePointer(event: PointerEvent) {
			if (event.target instanceof Node && !root.current?.contains(event.target)) {
				setOpen(false);
			}
		}
		function handleKey(event: KeyboardEvent) {
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				setOpen(false);
				trigger.current?.focus();
			}
		}
		document.addEventListener("pointerdown", handlePointer);
		document.addEventListener("keydown", handleKey);
		return () => {
			document.removeEventListener("pointerdown", handlePointer);
			document.removeEventListener("keydown", handleKey);
		};
	}, [open]);
	if (!user) return null;
	const initials = user.name
		.trim()
		.split(/\s+/u)
		.slice(0, 2)
		.map((part) => Array.from(part)[0] ?? "")
		.join("");
	return (
		<div ref={root} className="relative border-t pt-3">
			<button
				ref={trigger}
				type="button"
				aria-label={t("shell.accountMenu")}
				aria-expanded={open}
				aria-controls={open ? panelId : undefined}
				title={collapsed ? t("shell.accountMenu") : undefined}
				onClick={() => setOpen((value) => !value)}
				className={cn(
					"flex w-full items-center gap-2 rounded-md p-2 text-start hover:bg-accent",
					collapsed && "justify-center px-0",
				)}
			>
				<span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary">
					{initials}
				</span>
				{!collapsed && (
					<>
						<span className="min-w-0 flex-1">
							<span dir="auto" className="block truncate text-sm font-medium">{user.name}</span>
							<span className="block text-xs text-muted-foreground">
								{t(user.role === "ADMIN" ? "shell.admin" : "shell.staff")}
							</span>
						</span>
						<ChevronUp aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
					</>
				)}
			</button>
			{open && (
				<div
					id={panelId}
					className={cn(
						"absolute bottom-full start-0 z-30 mb-2 w-56 max-w-[calc(100vw-2rem)] rounded-lg border bg-card p-2 text-card-foreground shadow-card",
						!collapsed && "w-full",
					)}
				>
					<p className="truncate px-2 py-1 text-xs text-muted-foreground" dir="ltr">{user.email}</p>
					<Button
						className="flex w-full items-center gap-2 border-transparent text-start"
						disabled={isLoggingOut}
						onClick={() => void logout().catch(() => undefined)}
					>
						<LogOut aria-hidden="true" className="size-4 shrink-0" />
						{t(isLoggingOut ? "signingOut" : "signOut")}
					</Button>
				</div>
			)}
		</div>
	);
}
