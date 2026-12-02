import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { passwordPolicy } from "@inventory/shared";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/lib/http";
import { useAcceptInvitationMutation, useCreateInvitationMutation } from "./useInvitationMutations";

const inviteSchema = z.object({ name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"), email: z.string().trim().toLowerCase().email("emailInvalid").max(254, "emailInvalid"), locale: z.enum(["en", "fa"]) });
const passwordSchema = z.object({ password: z.string().min(passwordPolicy.minLength, "passwordLength").max(passwordPolicy.maxLength, "passwordLength"), confirmPassword: z.string() }).refine((data) => data.password === data.confirmPassword, { path: ["confirmPassword"], message: "passwordMismatch" });
export function invitationErrorKey(error: unknown) {
	const code = error instanceof ApiError ? error.code : "";
	return ["EMAIL_ALREADY_REGISTERED", "RATE_LIMITED", "INVITATION_CONFLICT", "INVITATION_UNAVAILABLE"].includes(code) ? `errors.${code}` : "errors.generic";
}
export function useInviteStaffForm(actorId: string, onDone: () => void) {
	const { i18n } = useTranslation();
	const form = useForm<z.infer<typeof inviteSchema>>({ resolver: zodResolver(inviteSchema), defaultValues: { name: "", email: "", locale: i18n.language === "fa" ? "fa" : "en" } });
	const mutation = useCreateInvitationMutation(actorId, onDone);
	return { ...mutation, register: form.register, errors: form.formState.errors, submit: form.handleSubmit((values) => { if (!mutation.isPending) mutation.mutate(values); }), errorKey: invitationErrorKey(mutation.error) };
}
export function useAcceptInvitationForm(token: string) {
	const mutation = useAcceptInvitationMutation();
	const form = useForm<z.infer<typeof passwordSchema>>({ resolver: zodResolver(passwordSchema), defaultValues: { password: "", confirmPassword: "" } });
	return { ...mutation, register: form.register, errors: form.formState.errors, submit: form.handleSubmit((values) => { if (!mutation.isPending) mutation.mutate({ ...values, token }, { onSettled: () => { form.reset(); } }); }), errorKey: invitationErrorKey(mutation.error) };
}
