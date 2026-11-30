import { useId, type ComponentProps, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { UseFormRegisterReturn } from "react-hook-form";
import { LockKeyhole } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type RegistrationFieldProps = Pick<
	ComponentProps<"input">,
	"type" | "autoComplete" | "dir"
> & {
	label: string;
	registration: UseFormRegisterReturn;
	errorKey?: string;
	hint?: ReactNode;
};

export function RegistrationField({
	label,
	registration,
	errorKey,
	hint,
	...input
}: RegistrationFieldProps) {
	const id = useId();
	const { t } = useTranslation();
	const description = [hint && `${id}-hint`, errorKey && `${id}-error`]
		.filter(Boolean)
		.join(" ");
	return (
		<div className="mb-4">
			<Label htmlFor={id} className="flex items-center gap-1.5">
				{input.type === "password" && (
					<LockKeyhole
						aria-hidden="true"
						className="size-3.5 text-muted-foreground"
						strokeWidth={1.6}
					/>
				)}
				{label}
			</Label>
			<Input
				id={id}
				aria-invalid={Boolean(errorKey)}
				aria-describedby={description || undefined}
				{...input}
				{...registration}
			/>
			{hint && (
				<div
					id={`${id}-hint`}
					className="mt-2 text-xs text-muted-foreground empty:hidden"
				>
					{hint}
				</div>
			)}
			{errorKey && (
				<p id={`${id}-error`} className="mt-1 text-sm text-destructive">
					{t(`validation.${errorKey}`)}
				</p>
			)}
		</div>
	);
}
