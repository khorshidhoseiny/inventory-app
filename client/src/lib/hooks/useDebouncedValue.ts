import { useEffect, useState } from "react";

/** A real time boundary: do not debounce by copying server data into state. */
export function useDebouncedValue<T>(value: T, delay: number): T {
	const [settled, setSettled] = useState(value);
	useEffect(() => {
		if (Object.is(settled, value)) return;
		const timer = window.setTimeout(() => setSettled(value), delay);
		return () => window.clearTimeout(timer);
	}, [value, delay, settled]);
	return settled;
}
