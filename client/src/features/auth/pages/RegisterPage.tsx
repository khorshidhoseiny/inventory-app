import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ApiError } from "@/lib/http";
import { RegistrationForm } from "../components/RegistrationForm";
import { useRegisterEmail } from "../hooks/useAuthMutations";
import type { RegistrationValues } from "../hooks/useRegistrationForm";

export function RegisterPage() {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const registration = useRegisterEmail();
	function submit(values: RegistrationValues) {
		registration.mutate(
			{ ...values, locale: i18n.language === "fa" ? "fa" : "en" },
			{
				onSuccess: () =>
					navigate(
						`/registration-status?email=${encodeURIComponent(values.email)}`,
					),
			},
		);
	}
	const errorCode =
		registration.error instanceof ApiError
			? registration.error.code
			: registration.isError
				? "INTERNAL_ERROR"
				: undefined;
	return (
		<div className="auth-page">
			<Card aria-labelledby="register-title">
				<h1 id="register-title" className="mb-5 text-2xl font-bold">
					{t("register.title")}
				</h1>
				<div className="mb-6 grid grid-cols-2 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-800">
					<Button type="button" aria-pressed="true">
						{t("auth.email")}
					</Button>
					<Button type="button" className="border-transparent" disabled>
						{t("auth.telegram")}
					</Button>
				</div>
				<RegistrationForm
					onSubmit={submit}
					isPending={registration.isPending}
					errorCode={errorCode}
				/>
				<p className="mt-5 text-center text-sm text-neutral-600 dark:text-neutral-300">
					{t("register.hasAccount")}{" "}
					<Link to="/login">{t("register.signIn")}</Link>
				</p>
			</Card>
		</div>
	);
}
