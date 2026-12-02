import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = {
	neutral: "border-border bg-muted text-muted-foreground",
	success: "border-primary/20 bg-primary/10 text-primary",
	warning: "border-warning/25 bg-warning/10 text-warning",
	destructive: "border-destructive/25 bg-destructive/10 text-destructive",
};

export function Badge({ className, variant = "neutral", ...props }: ComponentProps<"span"> & { variant?: keyof typeof variants }) {
	return <span data-slot="badge" className={cn("inline-flex w-fit shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium", variants[variant], className)} {...props} />;
}
