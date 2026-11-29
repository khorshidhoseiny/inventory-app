import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";
export function Button({
	className,
	type = "button",
	...props
}: ComponentProps<"button">) {
	return (
		<button
			type={type}
			className={cn(
				"rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent focus-visible:outline-2",
				className,
			)}
			{...props}
		/>
	);
}
