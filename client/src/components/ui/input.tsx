import type * as React from "react";

import { cn } from "../../lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
	return (
		<input
			className={cn(
				"h-11 w-full rounded-md border border-input bg-card px-3 py-2 text-base text-card-foreground placeholder:text-muted-foreground focus:border-ring aria-invalid:border-destructive disabled:bg-muted",
				className,
			)}
			{...props}
		/>
	);
}
