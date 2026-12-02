import type { UserManagementAction } from "@inventory/shared";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ApiError } from "@/lib/http";
import { useUserActionMutation } from "./useUserActionMutation";

const actionErrors = {
	PASSWORD_REAUTH_REQUIRED: "reauthRequired",
	INVALID_REAUTH_PASSWORD: "wrongPassword",
	SELF_MANAGEMENT_FORBIDDEN: "selfManagementForbidden",
	LAST_ACTIVE_ADMIN: "lastActiveAdmin",
	ACCOUNT_CONFLICT: "accountConflict",
	REVIEW_CONFLICT: "reviewConflict",
	RATE_LIMITED: "reviewRateLimit",
} as const;

function actionErrorKey(code: string | undefined) {
	return code && Object.hasOwn(actionErrors, code) ? actionErrors[code as keyof typeof actionErrors] : "reviewError";
}

const actionFormSchema = z.object({ reason: z.string().max(500), password: z.string().max(128) });
type ActionFields = z.infer<typeof actionFormSchema>;

export function useUserActionForm(actorId: string, id: string, decision: UserManagementAction, onDone: () => void) {
	const { mutate, isPending, isError, error } = useUserActionMutation(actorId, id, decision, onDone);
	const code = error instanceof ApiError ? error.code : undefined;
	const needsPassword = code === "PASSWORD_REAUTH_REQUIRED" || code === "INVALID_REAUTH_PASSWORD";
	const form = useForm<ActionFields>({ resolver: zodResolver(actionFormSchema), defaultValues: { reason: "", password: "" } });
	const submit = form.handleSubmit((values) => {
		if (isPending) return;
		if (needsPassword && !values.password) {
			form.setError("password", { type: "required" }, { shouldFocus: true });
			return;
		}
		mutate({ ...(decision === "reject" && values.reason.trim() ? { reason: values.reason.trim() } : {}), ...(needsPassword && values.password ? { password: values.password } : {}) }, { onSettled: () => form.resetField("password") });
	});
	return { register: form.register, errors: form.formState.errors, submit, isPending, isError, error, code, errorKey: actionErrorKey(code), needsPassword };
}
