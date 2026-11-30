import { passwordPolicy } from "@inventory/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

const schema = z
	.object({
		name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
		email: z.string().trim().email("emailInvalid").max(254, "emailInvalid"),
		password: z
			.string()
			.min(passwordPolicy.minLength, "passwordLength")
			.max(passwordPolicy.maxLength, "passwordLength"),
		confirmPassword: z.string(),
	})
	.refine((value) => value.password === value.confirmPassword, {
		path: ["confirmPassword"],
		message: "passwordMismatch",
	});

export type RegistrationValues = z.infer<typeof schema>;

export function useRegistrationForm() {
	return useForm<RegistrationValues>({
		resolver: zodResolver(schema),
		defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
	});
}
