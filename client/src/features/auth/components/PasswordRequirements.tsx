import { passwordPolicy } from "@inventory/shared";
import { Check } from "lucide-react";
import { useWatch, type Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { RegistrationValues } from "../hooks/useRegistrationForm";

export function PasswordRequirements({
	control,
}: {
	control: Control<RegistrationValues>;
}) {
	const { t, i18n } = useTranslation();
	const [password, confirmation] = useWatch({
		control,
		name: ["password", "confirmPassword"],
	});
	const length = password.length;
	if (length === 0) return null;
	const rules = [
		{
			key: "minimum",
			met: length >= passwordPolicy.minLength,
			limit: passwordPolicy.minLength,
		},
		{
			key: "maximum",
			met: length <= passwordPolicy.maxLength,
			limit: passwordPolicy.maxLength,
		},
		{ key: "match", met: password === confirmation },
	];

	return (
		<div className="transition-opacity duration-200 starting:opacity-0 motion-reduce:transition-none">
			<ul
				aria-label={t("register.requirements.title")}
				aria-live="polite"
				className="grid gap-1.5 text-xs"
			>
				{rules.map(({ key, met, limit }) => (
					<li
						key={key}
						data-met={met}
						className="group flex items-center gap-2 text-muted-foreground transition-colors duration-200 motion-reduce:transition-none"
					>
						<span
							aria-hidden="true"
							className="grid size-4 shrink-0 place-items-center rounded-full border border-current transition-colors duration-200 group-data-[met=true]:border-highlight group-data-[met=true]:bg-highlight motion-reduce:transition-none"
						>
							<Check
								strokeWidth={3}
								className="size-3 scale-75 text-highlight-foreground opacity-0 starting:opacity-0 starting:scale-75 transition-[scale,opacity] duration-200 ease-out group-data-[met=true]:scale-100 group-data-[met=true]:opacity-100 motion-reduce:transition-none"
							/>
						</span>
						<span>
							{t(`register.requirements.${key}`, {
								limit: limit?.toLocaleString(i18n.language),
							})}
						</span>
						<span className="sr-only">
							{t(
								met
									? "register.requirements.met"
									: "register.requirements.pending",
							)}
						</span>
					</li>
				))}
			</ul>
			<p className="mt-2">{t("register.passwordHint")}</p>
		</div>
	);
}
