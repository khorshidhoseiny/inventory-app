import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ApiError } from "@/lib/http";
import { LoginForm } from "../components/LoginForm";
import { useAuth } from "../hooks/useAuth";
import type { LoginValues } from "../hooks/useLoginForm";

export function LoginPage() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const { user, login, isLoggingIn } = useAuth();
	const from = (location.state as { from?: string } | null)?.from ?? "/stock";
	const [error, setError] = useState<unknown>();
	if (user) return <Navigate to={from} replace />;
	function submit(values: LoginValues) {
		setError(undefined);
		void login(values)
			.then(() => navigate(from, { replace: true }))
			.catch(setError);
	}
	const errorCode =
		error instanceof ApiError
			? error.code
			: error
				? "INTERNAL_ERROR"
				: undefined;
	return (
		<div className="auth-page">
			<Card aria-labelledby="login-title">
				<h1 id="login-title" className="mb-5 text-2xl font-bold">
					{t("login.title")}
				</h1>
				<div className="mb-6 grid grid-cols-2 rounded-lg bg-muted p-1">
					<Button variant="tab" aria-pressed="true">
						{t("auth.email")}
					</Button>
					<Button variant="tab" disabled>
						{t("auth.telegram")}
					</Button>
				</div>
				<LoginForm
					onSubmit={submit}
					isPending={isLoggingIn}
					errorCode={errorCode}
				/>
				<p className="mt-5 text-center text-sm text-muted-foreground">
					{t("login.noAccount")}{" "}
					<Link
						to="/register"
						className="text-primary hover:text-primary-hover"
					>
						{t("login.signUp")}
					</Link>
				</p>
			</Card>
		</div>
	);
}
