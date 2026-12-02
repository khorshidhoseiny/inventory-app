import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Table({ className, containerLabel, ...props }: ComponentProps<"table"> & { containerLabel?: string }) {
	return <div data-slot="table-container" role={containerLabel ? "region" : undefined} aria-label={containerLabel} tabIndex={containerLabel ? 0 : undefined} className="relative w-full overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"><table data-slot="table" className={cn("w-full caption-bottom text-sm", className)} {...props} /></div>;
}
export function TableHeader({ className, ...props }: ComponentProps<"thead">) {
	return <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />;
}
export function TableBody({ className, ...props }: ComponentProps<"tbody">) {
	return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}
export function TableRow({ className, ...props }: ComponentProps<"tr">) {
	return <tr data-slot="table-row" className={cn("border-b transition-colors hover:bg-muted/50", className)} {...props} />;
}
export function TableHead({ className, ...props }: ComponentProps<"th">) {
	return <th data-slot="table-head" className={cn("h-11 whitespace-nowrap px-4 text-start align-middle text-xs font-medium text-muted-foreground", className)} {...props} />;
}
export function TableCell({ className, ...props }: ComponentProps<"td">) {
	return <td data-slot="table-cell" className={cn("whitespace-nowrap px-4 py-3 align-middle", className)} {...props} />;
}
