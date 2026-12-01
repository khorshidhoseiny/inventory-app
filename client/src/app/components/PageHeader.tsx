import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
	return (
		<div className="mb-6 flex flex-wrap items-start justify-between gap-4">
			<div className="min-w-0 space-y-1">
				<h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
				{description && <p className="text-sm text-muted-foreground">{description}</p>}
			</div>
			{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
		</div>
	);
}
