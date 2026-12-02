import type { SessionUser } from "@inventory/shared";
import { createContext, type ReactNode } from "react";
import type { EmailLoginRequest } from "../api";
import { useSessionLifecycle } from "../hooks/useSessionLifecycle";
import { useLoginMutation, useLogoutMutation, type Publish } from "../hooks/useSessionMutations";
import { useSessionQuery } from "../hooks/useSessionQuery";

interface AuthContextValue {
	user: SessionUser | null;
	isPending: boolean;
	login: (input: EmailLoginRequest) => Promise<SessionUser>;
	logout: () => Promise<void>;
	isLoggingIn: boolean;
	isLoggingOut: boolean;
	// Optional for compatibility with existing isolated AuthContext test fixtures.
	publishSession?: Publish;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
	const session = useSessionQuery();
	const publish = useSessionLifecycle(session.data?.id);
	const loginMutation = useLoginMutation(publish);
	const logoutMutation = useLogoutMutation(publish);

	return (
		<AuthContext.Provider
			value={{
				user: session.data ?? null,
				isPending: session.isPending,
				login: loginMutation.mutateAsync,
				logout: async () => { await logoutMutation.mutateAsync(); },
				isLoggingIn: loginMutation.isPending,
				isLoggingOut: logoutMutation.isPending,
				publishSession: publish,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}
