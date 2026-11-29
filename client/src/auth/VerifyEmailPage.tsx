import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";

import { Card } from "../components/ui/card";
import { ApiError, verifyEmail } from "../lib/api";

export function VerifyEmailPage() {
	const { t } = useTranslation();
	const [params] = useSearchParams();
	const token = params.get("token") ?? "";
	const mutation = useMutation({ mutationFn: () => verifyEmail(token) });
	useEffect(() => {
		if (token && mutation.isIdle) mutation.mutate();
	}, [token, mutation]);
	const errorCode = mutation.error instanceof ApiError ? mutation.error.code : "VERIFICATION_INVALID";
	return (
		<div className="auth-page">
			<Card aria-labelledby="verify-title" className="text-center">
				<h1 id="verify-title" className="mb-3 text-2xl font-bold">
					{t(mutation.isSuccess ? "verify.successTitle" : mutation.isError || !token ? "verify.errorTitle" : "verify.loadingTitle")}
				</h1>
				<p role="status">
					{t(mutation.isSuccess ? "verify.awaitingAdmin" : mutation.isError || !token ? `api.${errorCode}` : "verify.loading")}
				</p>
				<p className="mt-6"><Link to="/login">{t("verify.signIn")}</Link></p>
			</Card>
		</div>
	);
}
