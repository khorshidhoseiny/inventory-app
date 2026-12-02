import i18n from "@/i18n";
import type { AdminUser, SessionUser } from "@inventory/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AuthContext } from "@/features/auth/components/AuthProvider";
import { sessionKey } from "@/lib/queryKeys";
import { AdminUsersRoute } from "./AdminUsersRoute";

const session: SessionUser = { id: "admin-id", name: "Reader", email: "reader@example.com", role: "ADMIN", status: "active", preferredLanguage: "en" };
const verified: AdminUser = { id: "verified-id", name: "Verified Applicant", email: "verified@example.com", role: "STAFF", status: "pending", preferredLanguage: "en", emailVerifiedAt: "2026-11-25T00:00:00.000Z", createdAt: "2026-11-24T00:00:00.000Z", lastLoginAt: null };
const unverified: AdminUser = { ...verified, id: "unverified-id", name: "Unverified Applicant", email: "unverified@example.com", emailVerifiedAt: null };

beforeEach(async () => { await i18n.changeLanguage("en"); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function renderPage(user: SessionUser) {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	client.setQueryData(sessionKey, user);
	return render(<QueryClientProvider client={client}>
		<AuthContext.Provider value={{ user, isPending: false, login: vi.fn(), logout: vi.fn(), isLoggingIn: false, isLoggingOut: false }}>
			<MemoryRouter initialEntries={["/users"]}><AdminUsersRoute /></MemoryRouter>
		</AuthContext.Provider>
	</QueryClientProvider>);
}

function json(data: unknown) { return new Response(JSON.stringify({ data }), { headers: { "Content-Type": "application/json" } }); }

test("Staff cannot mount the Admin read queries", () => {
	const spy = vi.spyOn(globalThis, "fetch");
	renderPage({ ...session, role: "STAFF" });
	expect(screen.getByRole("heading", { name: "Access denied" })).toBeVisible();
	expect(spy).not.toHaveBeenCalled();
});

test("renders server data and isolates the verified review queue from All Users", async () => {
	const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = new URL(String(input), "http://localhost");
		if (url.pathname.endsWith("/summary")) return json({ total: 2, active: 0, pendingReview: 1, suspended: 0 });
		const items = url.searchParams.get("verification") === "verified" ? [verified] : [verified, unverified];
		return json({ items, total: items.length, page: 1, limit: 10 });
	});
	renderPage(session);
	expect(await screen.findByText("Unverified Applicant")).toBeVisible();
	expect(screen.getByText("Verified Applicant")).toBeVisible();
	expect(screen.getByText("Awaiting email verification")).toBeVisible();
	await userEvent.click(screen.getByRole("button", { name: /Review queue/ }));
	await waitFor(() => expect(screen.queryByText("Unverified Applicant")).not.toBeInTheDocument());
	expect(await screen.findByText("Verified Applicant")).toBeVisible();
	expect(spy.mock.calls.some(([input]) => String(input).includes("status=pending") && String(input).includes("verification=verified"))).toBe(true);
	expect(screen.getByRole("button", { name: /Invitations/ })).toBeEnabled();
});


test("search has one URL source, preserves spaces and combines filters before the debounced request", async () => {
	const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
		const url = new URL(String(input), "http://localhost");
		if (url.pathname.endsWith("/summary")) return json({ total: 1, active: 0, pendingReview: 1, suspended: 0 });
		return json({ items: [verified], total: 1, page: Number(url.searchParams.get("page")), limit: 10 });
	});
	renderPage(session);
	await screen.findByText("Verified Applicant");
	const search = screen.getByRole("searchbox", { name: "Search by name or email" });
	fireEvent.change(search, { target: { value: "Verified " } });
	expect(search).toHaveValue("Verified ");
	fireEvent.change(search, { target: { value: "Verified Applicant" } });
	fireEvent.change(screen.getByLabelText("Filter by role"), { target: { value: "STAFF" } });
	const searches = () => spy.mock.calls.map(([input]) => new URL(String(input), "http://localhost")).filter((url) => url.searchParams.has("search"));
	expect(searches()).toHaveLength(0);
	await waitFor(() => expect(searches().some((url) => url.searchParams.get("search") === "Verified Applicant" && url.searchParams.get("role") === "STAFF")).toBe(true));
	expect(searches().every((url) => url.searchParams.get("search") === "Verified Applicant")).toBe(true);
	fireEvent.change(search, { target: { value: "discard me" } });
	fireEvent.click(screen.getByRole("button", { name: "Reset filters" }));
	expect(search).toHaveValue("");
	await waitFor(() => expect(screen.getByRole("button", { name: "Actions for Verified Applicant" })).toBeEnabled());
	expect(searches().some((url) => url.searchParams.get("search") === "discard me")).toBe(false);
});

test("review confirmation requests password only when required and invalidates queue after success", async () => {
	let approved = false;
	let writes = 0;
	const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
		const url = new URL(String(input), "http://localhost");
		if (url.pathname.endsWith("/approve")) {
			writes++;
			if (writes === 1) return new Response(JSON.stringify({ error: { code: "PASSWORD_REAUTH_REQUIRED" } }), { status: 403, headers: { "Content-Type": "application/json" } });
			expect(JSON.parse(String(init?.body))).toEqual({ password: "test password" });
			approved = true;
			return json({ status: "active" });
		}
		if (url.pathname.endsWith("/summary")) return json({ total: 1, active: Number(approved), pendingReview: Number(!approved), suspended: 0 });
		const items = approved ? [] : [verified];
		return json({ items, total: items.length, page: 1, limit: 10 });
	});
	renderPage(session);
	await screen.findByText("Verified Applicant");
	await userEvent.click(screen.getByRole("button", { name: /Review queue/ }));
	await userEvent.click(await screen.findByRole("button", { name: "Approve" }));
	const dialog = screen.getByRole("dialog", { name: "Approve" });
	expect(within(dialog).queryByLabelText("Your current password")).not.toBeInTheDocument();
	await userEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
	await userEvent.type(await within(dialog).findByLabelText("Your current password"), "test password");
	await userEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
	await waitFor(() => expect(screen.queryByRole("dialog", { name: "Approve" })).not.toBeInTheDocument());
	expect(await screen.findByText("No applications to review")).toBeVisible();
	expect(writes).toBe(2);
	expect(spy.mock.calls.filter(([input]) => String(input).endsWith("/summary")).length).toBeGreaterThan(1);
});

test("promotion uses PATCH, waits for confirmation and refreshes the row", async () => {
	let role: AdminUser["role"] = "STAFF";
	const target: AdminUser = { ...verified, status: "active" };
	const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
		const url = new URL(String(input), "http://localhost");
		if (url.pathname.endsWith("/role")) {
			expect(init?.method).toBe("PATCH"); expect(JSON.parse(String(init?.body))).toEqual({ role: "ADMIN" });
			role = "ADMIN"; return json({ role, status: "active", revokedSessions: 1 });
		}
		if (url.pathname.endsWith("/summary")) return json({ total: 1, active: 1, pendingReview: 0, suspended: 0 });
		return json({ items: [{ ...target, role }], total: 1, page: 1, limit: 10 });
	});
	renderPage(session);
	await screen.findByText(target.name);
	await userEvent.click(screen.getByRole("button", { name: `Actions for ${target.name}` }));
	await userEvent.click(await screen.findByRole("menuitem", { name: "Promote to Admin" }));
	const dialog = screen.getByRole("dialog", { name: "Promote to Admin" });
	expect(spy.mock.calls.filter(([input]) => String(input).endsWith("/role"))).toHaveLength(0);
	await userEvent.click(within(dialog).getByRole("button", { name: "Promote to Admin" }));
	await waitFor(() => expect(screen.queryByRole("dialog", { name: "Promote to Admin" })).not.toBeInTheDocument());
	expect(spy.mock.calls.filter(([input]) => String(input).endsWith("/role"))).toHaveLength(1);
	await userEvent.click(screen.getByRole("button", { name: `Actions for ${target.name}` }));
	expect(await screen.findByRole("menuitem", { name: "Demote to Staff" })).toBeVisible();
});

test("invitation tab reads its own data and creates a Staff invitation via the feature mutation", async () => {
	let created = false;
	const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
		const url = new URL(String(input), "http://localhost");
		if (url.pathname.endsWith("/summary")) return json({ total: 1, active: 1, pendingReview: 0, suspended: 0 });
		if (init?.method === "POST" && url.pathname.endsWith("/users")) {
			expect(JSON.parse(String(init.body))).toEqual({ name: "New Staff", email: "new@example.com", locale: "en" });
			created = true;
			return json({ id: "invite-id" });
		}
		if (url.pathname.endsWith("/invitations")) return json({ items: created ? [{ id: "invite-id", name: "New Staff", email: "new@example.com", locale: "en", status: "pending", deliveryStatus: "pending", createdAt: "2026-12-01T00:00:00.000Z", expiresAt: "2026-12-04T00:00:00.000Z" }] : [], total: Number(created), page: 1, limit: 10 });
		return json({ items: [], total: 0, page: 1, limit: 10 });
	});
	renderPage(session);
	await userEvent.click(screen.getByRole("button", { name: "Invitations" }));
	await screen.findByText("No invitations found.");
	await userEvent.click(screen.getByRole("button", { name: "Invite Staff" }));
	const dialog = await screen.findByRole("dialog");
	await userEvent.type(within(dialog).getByLabelText("Name"), "New Staff");
	await userEvent.type(within(dialog).getByLabelText("Email"), "new@example.com");
	await userEvent.click(within(dialog).getByRole("button", { name: "Invite Staff" }));
	await screen.findByText("new@example.com");
	expect(spy.mock.calls.some(([url, init]) => String(url).endsWith("/users") && init?.method === "POST")).toBe(true);
});
