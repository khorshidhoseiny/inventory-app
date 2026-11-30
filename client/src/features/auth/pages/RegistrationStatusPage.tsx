import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useResendVerification } from "../hooks/useAuthMutations";

export function RegistrationStatusPage() {
	const { t } = useTranslation();
	const [params] = useSearchParams();
	const email = params.get("email") ?? "";
	const mutation = useResendVerification();
	return (
		<div className="auth-page">
			<Card aria-labelledby="status-title" className="text-center">
				<h1 id="status-title" className="mb-3 text-2xl font-bold">
					{t("registrationStatus.title")}
				</h1>
				<p className="mb-2">{t("registrationStatus.description")}</p>
				{email && (
					<p className="mb-6 font-medium" dir="ltr">
						{email}
					</p>
				)}
				<Button
					variant="primary"
					onClick={() => mutation.mutate(email)}
					disabled={!email || mutation.isPending}
				>
					{t("registrationStatus.resend")}
				</Button>
				{mutation.isSuccess && (
					<p role="status" className="mt-3 text-sm">
						{t("registrationStatus.accepted")}
					</p>
				)}
				<p className="mt-6">
					<Link to="/register">{t("registrationStatus.back")}</Link>
				</p>
			</Card>
		</div>
	);
}
