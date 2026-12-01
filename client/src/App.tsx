import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router";
import { AppRoutes } from "./app/AppRoutes";
import { Header } from "./app/Header";
import { AuthProvider } from "./features/auth/components/AuthProvider";

const queryClient = new QueryClient();

export function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<AuthProvider>
				<BrowserRouter>
					<Header />
					<AppRoutes />
				</BrowserRouter>
			</AuthProvider>
		</QueryClientProvider>
	);
}
