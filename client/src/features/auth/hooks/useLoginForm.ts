import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

const schema = z.object({
	email: z.string().trim().email("emailInvalid").max(254, "emailInvalid"),
	password: z.string().min(1, "passwordRequired").max(128, "passwordLength"),
});

export type LoginValues = z.infer<typeof schema>;

export function useLoginForm() {
	return useForm<LoginValues>({
		resolver: zodResolver(schema),
		defaultValues: { email: "", password: "" },
	});
}
