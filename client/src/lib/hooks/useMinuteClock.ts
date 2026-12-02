import { useEffect, useState } from "react";

/** UI-only clock; one interval per screen, independent of query refetches. */
export function useMinuteClock() {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = window.setInterval(() => setNow(Date.now()), 60_000);
		return () => window.clearInterval(timer);
	}, []);
	return now;
}
