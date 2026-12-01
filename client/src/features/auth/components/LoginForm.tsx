import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { RegistrationField } from "./RegistrationField";
import { useLoginForm, type LoginValues } from "../hooks/useLoginForm";

export function LoginForm({
	onSubmit,
	isPending,
	errorCode,
}: {
	onSubmit: (values: LoginValues) => void;
	isPending: boolean;
	errorCode?: string;
}) {
	const { t } = useTranslation();
	const {
		register,
		handleSubmit,
		formState: { errors },
	} = useLoginForm();
	return (
		<form onSubmit={handleSubmit(onSubmit)} noValidate>
			<RegistrationField
				label={t("login.email")}
				registration={register("email")}
				errorKey={errors.email?.message}
				type="email"
				autoComplete="email"
				dir="ltr"
			/>
			<RegistrationField
				label={t("login.password")}
				registration={register("password")}
				errorKey={errors.password?.message}
				type="password"
				autoComplete="current-password"
			/>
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
				{t(isPending ? "login.submitting" : "login.submit")}
			</Button>
		</form>
	);
}
