import type { ReactNode } from "react";
import { Skeleton } from "./skeleton";

export function StatCard({ title, value, icon, onClick, pressed }: { title: string; value: string; icon: ReactNode; onClick: () => void; pressed: boolean }) {
	return (
		<button type="button" aria-pressed={pressed} onClick={onClick} className="min-w-0 rounded-xl border bg-card p-4 text-start text-card-foreground shadow-card transition-colors hover:border-primary/60 aria-pressed:border-primary/70 md:p-5">
			<span className="flex items-start justify-between gap-2">
				<span className="text-sm font-medium text-muted-foreground">{title}</span>
				<span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">{icon}</span>
			</span>
			<span className="mt-3 block text-2xl font-bold tabular-nums md:text-3xl">{value}</span>
		</button>
	);
}

export function StatCardSkeleton() {
	return <div aria-hidden="true" className="min-w-0 rounded-xl border bg-card p-4 md:p-5"><div className="flex justify-between gap-2"><Skeleton className="h-4 w-24 max-w-full" /><Skeleton className="size-9 shrink-0" /></div><Skeleton className="mt-3 h-9 w-16" /></div>;
}
