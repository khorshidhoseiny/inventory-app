import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

const variants = {
	outline: "border-input bg-card text-card-foreground enabled:hover:bg-accent enabled:hover:text-accent-foreground",
	primary: "border-primary bg-primary text-primary-foreground enabled:hover:border-primary-hover enabled:hover:bg-primary-hover",
	tab: "border-transparent text-muted-foreground aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-card-foreground",
};

export function Button({
	className,
	type = "button",
	variant = "outline",
	...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
	return (
		<button
			type={type}
			className={cn(
				"rounded-md border px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-65",
				variants[variant],
				className,
			)}
			{...props}
		/>
	);
}
