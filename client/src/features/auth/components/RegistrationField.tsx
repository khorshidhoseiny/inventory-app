import { useId, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type RegistrationFieldProps = Pick<
	ComponentProps<"input">,
	"type" | "autoComplete" | "dir"
> & {
	label: string;
	registration: UseFormRegisterReturn;
	errorKey?: string;
	hint?: string;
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
			<Label htmlFor={id}>{label}</Label>
			<Input
				id={id}
				aria-invalid={Boolean(errorKey)}
				aria-describedby={description || undefined}
				{...input}
				{...registration}
			/>
			{hint && (
				<p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
					{hint}
				</p>
			)}
			{errorKey && (
				<p id={`${id}-error`} className="mt-1 text-sm text-destructive">
					{t(`validation.${errorKey}`)}
				</p>
			)}
		</div>
	);
}
