import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

// shadcn Skeleton pattern, using the existing neutral theme token.
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
	return (
		<div
			data-slot="skeleton"
			aria-hidden="true"
			className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)}
			{...props}
		/>
	);
}
