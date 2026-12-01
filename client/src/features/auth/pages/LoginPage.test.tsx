import "@/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";

import i18n from "@/i18n";
import { AuthProvider } from "../components/AuthProvider";
import { LoginPage } from "./LoginPage";

afterEach(async () => {
	cleanup();
	vi.restoreAllMocks();
	localStorage.clear();
	await i18n.changeLanguage("en");
});

function renderPage() {
	return render(
		<QueryClientProvider
			client={
				new QueryClient({ defaultOptions: { queries: { retry: false } } })
			}
		>
			<AuthProvider>
				<MemoryRouter initialEntries={["/login"]}>
					<Routes>
						<Route path="/login" element={<LoginPage />} />
						<Route path="/stock" element={<h1>stock-page</h1>} />
						<Route path="/register" element={<h1>register-page</h1>} />
					</Routes>
				</MemoryRouter>
			</AuthProvider>
		</QueryClientProvider>,
	);
}

function jsonResponse(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json" },
	});
}

test("signs in with the email form and opens the protected destination", async () => {
	let signedIn = false;
	const user = {
		id: "user-1",
		name: "Active User",
		email: "active@example.com",
		role: "STAFF",
		status: "active",
		preferredLanguage: "en",
	};
	vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
		const path = String(input);
		if (path.endsWith("/login/email") && init?.method === "POST") {
			signedIn = true;
			return jsonResponse({ data: { user } });
		}
		if (path.endsWith("/me")) {
			return signedIn
				? jsonResponse({ data: { user } })
				: jsonResponse({ error: { code: "AUTH_REQUIRED" } }, 401);
		}
		if (path.endsWith("/csrf")) {
			return signedIn
				? jsonResponse({ data: { csrfToken: "csrf-token" } })
				: jsonResponse({ error: { code: "AUTH_REQUIRED" } }, 401);
		}
		return jsonResponse({ error: { code: "NOT_FOUND" } }, 404);
	});
	renderPage();
	const userEventApi = userEvent.setup();
	await userEventApi.type(
		await screen.findByLabelText("Email"),
		"active@example.com",
	);
	await userEventApi.type(
		screen.getByLabelText("Password"),
		"correct horse battery staple",
	);
	await userEventApi.click(screen.getByRole("button", { name: "Sign in" }));
	expect(
		await screen.findByRole("heading", { name: "stock-page" }),
	).toBeVisible();
	const loginCall = vi
		.mocked(fetch)
		.mock.calls.find(([input]) => String(input).endsWith("/login/email"));
	expect(loginCall).toBeDefined();
	expect(JSON.parse(String(loginCall?.[1]?.body))).toEqual({
		email: "active@example.com",
		password: "correct horse battery staple",
	});
});

test("shows localized account status without navigating", async () => {
	await i18n.changeLanguage("fa");
	vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
		const path = String(input);
		if (path.endsWith("/login/email") && init?.method === "POST") {
			return jsonResponse({ error: { code: "ACCOUNT_PENDING" } }, 403);
		}
		return jsonResponse({ error: { code: "AUTH_REQUIRED" } }, 401);
	});
	renderPage();
	const userEventApi = userEvent.setup();
	await userEventApi.type(
		await screen.findByLabelText("ایمیل"),
		"pending@example.com",
	);
	await userEventApi.type(
		screen.getByLabelText("رمز عبور"),
		"correct horse battery staple",
	);
	await userEventApi.click(screen.getByRole("button", { name: "ورود" }));
	expect(await screen.findByRole("alert")).toHaveTextContent(
		"حساب شما در انتظار تأیید ادمین است.",
	);
	await waitFor(() =>
		expect(screen.queryByText("stock-page")).not.toBeInTheDocument(),
	);
});
