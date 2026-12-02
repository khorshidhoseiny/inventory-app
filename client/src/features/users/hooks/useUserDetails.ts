import { useDialogSelection } from "@/lib/hooks/useDialogSelection";

export function useUserDetails() {
	const { selection, anchor, open, close, restoreFocus } = useDialogSelection<string>();
	return { selectedId: selection, tabAnchor: anchor, open, close, restoreFocus };
}
