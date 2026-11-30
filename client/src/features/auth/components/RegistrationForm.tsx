import { useId } from "react";
import { PasswordRequirements } from "./PasswordRequirements";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { RegistrationField } from "./RegistrationField";
import {
	useRegistrationForm,
	type RegistrationValues,
} from "../hooks/useRegistrationForm";

interface RegistrationFormProps {
	onSubmit: (values: RegistrationValues) => void;
	isPending: boolean;
	errorCode?: string;
}

export function RegistrationForm({
	onSubmit,
	isPending,
	errorCode,
}: RegistrationFormProps) {
	const requirementsId = useId();
	const { t } = useTranslation();
	const {
		register,
		control,
		handleSubmit,
		formState: { errors },
	} = useRegistrationForm();
	return (
		<form onSubmit={handleSubmit(onSubmit)} noValidate>
			<RegistrationField
				label={t("register.name")}
				registration={register("name")}
				errorKey={errors.name?.message}
				autoComplete="name"
			/>
			<RegistrationField
				label={t("register.email")}
				registration={register("email")}
				errorKey={errors.email?.message}
				type="email"
				autoComplete="email"
				dir="ltr"
			/>
			<RegistrationField
				label={t("register.password")}
				registration={register("password")}
				errorKey={errors.password?.message}
				describedBy={requirementsId}
				type="password"
				autoComplete="new-password"
				hint={t("register.passwordHint")}
			/>
			<RegistrationField
				label={t("register.confirmPassword")}
				registration={register("confirmPassword")}
				errorKey={errors.confirmPassword?.message}
				describedBy={requirementsId}
				type="password"
				autoComplete="new-password"
			/>
			<PasswordRequirements id={requirementsId} control={control} />
			{errorCode && (
				<p role="alert" className="mb-4 text-sm text-destructive">
					{t(`api.${errorCode}`, { defaultValue: t("api.INTERNAL_ERROR") })}
				</p>
			)}
			<Button
				variant="primary"
				className="w-full"
				type="submit"
				disabled={isPending}
			>
				{t(isPending ? "register.submitting" : "register.submit")}
			</Button>
		</form>
	);
}
