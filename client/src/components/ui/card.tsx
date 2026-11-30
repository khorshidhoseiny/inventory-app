import type * as React from "react";

import { cn } from "../../lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
	return (
		<section
			className={cn(
				"w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-card",
				className,
			)}
			{...props}
		/>
	);
}
