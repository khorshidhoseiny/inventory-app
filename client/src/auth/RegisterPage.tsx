import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { z } from "zod";

import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { ApiError, registerEmail } from "../lib/api";

const schema = z
	.object({
		name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
		email: z.string().trim().email("emailInvalid").max(254, "emailInvalid"),
		password: z.string().min(12, "passwordLength").max(128, "passwordLength"),
		confirmPassword: z.string(),
	})
	.refine((value) => value.password === value.confirmPassword, {
		path: ["confirmPassword"],
		message: "passwordMismatch",
	});

type FormValues = z.infer<typeof schema>;

export function RegisterPage() {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const form = useForm<FormValues>({
		resolver: zodResolver(schema),
		defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
	});
	const mutation = useMutation({
		mutationFn: (values: FormValues) =>
			registerEmail({
				...values,
				locale: i18n.language === "fa" ? "fa" : "en",
			}),
		onSuccess: (_data, values) => {
			navigate(`/registration-status?email=${encodeURIComponent(values.email)}`);
		},
	});

	const errorCode = mutation.error instanceof ApiError ? mutation.error.code : null;
	return (
		<div className="auth-page">
			<Card aria-labelledby="register-title">
				<h1 id="register-title" className="mb-5 text-2xl font-bold">
					{t("register.title")}
				</h1>
				<div className="mb-6 grid grid-cols-2 rounded-lg bg-neutral-100 p-1 dark:bg-neutral-800">
					<Button type="button" aria-pressed="true">{t("auth.email")}</Button>
					<Button type="button" className="border-transparent" disabled>
						{t("auth.telegram")}
					</Button>
				</div>
				<form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate>
					<Field id="register-name" label={t("register.name")} error={form.formState.errors.name?.message} t={t}>
						<Input id="register-name" autoComplete="name" {...form.register("name")} />
					</Field>
					<Field id="register-email" label={t("register.email")} error={form.formState.errors.email?.message} t={t}>
						<Input id="register-email" type="email" autoComplete="email" dir="ltr" {...form.register("email")} />
					</Field>
					<Field id="register-password" label={t("register.password")} error={form.formState.errors.password?.message} t={t}>
						<Input id="register-password" type="password" autoComplete="new-password" {...form.register("password")} />
						<p className="mt-1 text-xs text-neutral-500">{t("register.passwordHint")}</p>
					</Field>
					<Field id="register-confirm-password" label={t("register.confirmPassword")} error={form.formState.errors.confirmPassword?.message} t={t}>
						<Input id="register-confirm-password" type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
					</Field>
					{errorCode && (
						<p role="alert" className="mb-4 text-sm text-red-600">
							{t(`api.${errorCode}`, { defaultValue: t("api.INTERNAL_ERROR") })}
						</p>
					)}
					<Button className="w-full" type="submit" disabled={mutation.isPending}>
						{t(mutation.isPending ? "register.submitting" : "register.submit")}
					</Button>
				</form>
				<p className="mt-5 text-center text-sm text-neutral-600 dark:text-neutral-300">
					{t("register.hasAccount")} <Link to="/login">{t("register.signIn")}</Link>
				</p>
			</Card>
		</div>
	);
}

function Field({
	label,
	id,
	error,
	t,
	children,
}: {
	label: string;
	id: string;
	error?: string;
	t: (key: string) => string;
	children: React.ReactNode;
}) {
	return (
		<div className="mb-4">
			<Label htmlFor={id}>{label}</Label>
			{children}
			{error && <p className="mt-1 text-sm text-red-600">{t(`validation.${error}`)}</p>}
		</div>
	);
}
