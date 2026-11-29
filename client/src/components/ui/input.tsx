import type * as React from "react";

import { cn } from "../../lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
	return (
		<input
			className={cn(
				"h-11 w-full rounded-md border border-neutral-300 bg-transparent px-3 py-2 text-base outline-none transition focus:border-neutral-700 focus:ring-2 focus:ring-neutral-400/30 disabled:opacity-50 dark:border-neutral-700",
				className,
			)}
			{...props}
		/>
	);
}
