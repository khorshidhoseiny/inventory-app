import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router";
import { AppRoutes } from "./app/AppRoutes";
import { Header } from "./app/Header";

const queryClient = new QueryClient();

export function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<BrowserRouter>
				<Header />
				<AppRoutes />
			</BrowserRouter>
		</QueryClientProvider>
	);
}
