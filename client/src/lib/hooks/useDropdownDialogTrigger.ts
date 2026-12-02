import { useRef } from "react";

/** Prevent the menu from stealing focus when selecting an item opens a modal. */
export function useDropdownDialogTrigger() {
	const trigger = useRef<HTMLButtonElement>(null);
	const openingDialog = useRef(false);
	function openDialog(open: (element: HTMLButtonElement | null) => void) {
		openingDialog.current = true;
		open(trigger.current);
	}
	function onCloseAutoFocus(event: Event) {
		if (!openingDialog.current) return;
		event.preventDefault();
		openingDialog.current = false;
	}
	return { trigger, openDialog, onCloseAutoFocus };
}
