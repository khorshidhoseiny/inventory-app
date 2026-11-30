import "@/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";

import { RegisterPage } from "./RegisterPage";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

function renderPage() {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			<MemoryRouter initialEntries={["/register"]}>
				<Routes>
					<Route path="/register" element={<RegisterPage />} />
					<Route path="/registration-status" element={<h1>status-page</h1>} />
				</Routes>
			</MemoryRouter>
		</QueryClientProvider>,
	);
}

test("shows matching and password policy feedback", async () => {
	renderPage();
	const user = userEvent.setup();
	await user.type(screen.getByLabelText("Name"), "Test User");
	await user.type(screen.getByLabelText("Email"), "user@example.com");
	await user.type(screen.getByLabelText("Password"), "short");
	await user.type(screen.getByLabelText("Confirm password"), "different");
	await user.click(screen.getByRole("button", { name: "Create account" }));
	expect(
		await screen.findByText("Password must contain 12–128 characters."),
	).toBeVisible();
	expect(screen.getByText("Passwords do not match.")).toBeVisible();
});

test("submits all four fields and opens check-email status", async () => {
	const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
		new Response(JSON.stringify({ data: { status: "check_email" } }), {
			status: 202,
			headers: { "Content-Type": "application/json" },
		}),
	);
	renderPage();
	const user = userEvent.setup();
	await user.type(screen.getByLabelText("Name"), "Test User");
	await user.type(screen.getByLabelText("Email"), "user@example.com");
	await user.type(screen.getByLabelText("Password"), "a secure password");
	await user.type(
		screen.getByLabelText("Confirm password"),
		"a secure password",
	);
	await user.click(screen.getByRole("button", { name: "Create account" }));
	expect(
		await screen.findByRole("heading", { name: "status-page" }),
	).toBeVisible();
	const request = fetchMock.mock.calls[0];
	expect(request).toBeDefined();
	if (!request) throw new Error("Registration request was not sent");
	expect(request[0]).toBe("/api/v1/auth/register/email");
	expect(JSON.parse(String((request[1] as RequestInit).body))).toMatchObject({
		name: "Test User",
		email: "user@example.com",
		password: "a secure password",
		confirmPassword: "a secure password",
		locale: "en",
	});
});
