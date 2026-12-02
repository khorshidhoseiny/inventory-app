import { useCallback, useRef, useState } from "react";

/** Shared ephemeral dialog selection and keyboard focus restoration. */
export function useDialogSelection<T>() {
	const [selection, setSelection] = useState<T | null>(null);
	const trigger = useRef<HTMLElement | null>(null);
	const anchor = useRef<HTMLDivElement>(null);
	const open = useCallback((value: T, element: HTMLElement | null) => {
		trigger.current = element;
		setSelection(value);
	}, []);
	const close = useCallback(() => setSelection(null), []);
	const restoreFocus = useCallback(() => {
		if (trigger.current?.isConnected) trigger.current.focus();
		else anchor.current?.focus();
	}, []);
	return { selection, anchor, open, close, restoreFocus };
}
