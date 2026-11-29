import type * as React from "react";

import { cn } from "../../lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"section">) {
	return (
		<section
			className={cn(
				"w-full max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-700 dark:bg-neutral-900",
				className,
			)}
			{...props}
		/>
	);
}
