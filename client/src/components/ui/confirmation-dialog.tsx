import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

/** Shared accessible confirmation surface; the feature owns submission and errors. */
export function ConfirmationDialog({ title, description, dir, busy, onClose, restoreFocus, children }: {
	title: string; description: string; dir: "ltr" | "rtl"; busy: boolean;
	onClose: () => void; restoreFocus: () => void; children: ReactNode;
}) {
	return <Dialog.Root open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
		<Dialog.Portal>
			<Dialog.Overlay className="fixed inset-0 z-50 bg-overlay" />
			<Dialog.Content dir={dir} className="fixed start-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl border bg-card p-6 text-card-foreground shadow-card outline-none rtl:translate-x-1/2" onCloseAutoFocus={(event) => { event.preventDefault(); restoreFocus(); }} onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onPointerDownOutside={(event) => event.preventDefault()}>
				<Dialog.Title className="text-lg font-bold">{title}</Dialog.Title>
				<Dialog.Description className="mt-2 text-sm text-muted-foreground">{description}</Dialog.Description>
				{children}
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>;
}
