import type * as React from "react";

import { cn } from "../../lib/utils";

type LabelProps = Omit<React.ComponentProps<"label">, "htmlFor"> & {
	htmlFor: string;
	children: React.ReactNode;
};

export function Label({ className, htmlFor, children, ...props }: LabelProps) {
	return (
		<label
			htmlFor={htmlFor}
			className={cn("mb-2 block text-sm font-semibold", className)}
			{...props}
		>
			{children}
		</label>
	);
}
