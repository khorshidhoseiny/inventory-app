import { useMutation } from "@tanstack/react-query";
import { registerEmail, resendVerification, verifyEmail } from "../api";

export function useRegisterEmail() {
	return useMutation({ mutationFn: registerEmail });
}

export function useResendVerification() {
	return useMutation({ mutationFn: resendVerification });
}

export function useVerifyEmail() {
	return useMutation({ mutationFn: verifyEmail });
}
