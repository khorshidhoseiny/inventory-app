import { expect, test } from "vitest";
import { readSearchInput, readUserFilters, writeUserFilters } from "./userFilters";

test("defaults to All Users, newest first and ten rows", () => {
	expect(readUserFilters(new URLSearchParams())).toEqual({
		tab: "users", query: { search: "", role: undefined, status: undefined, verification: undefined, sortBy: "createdAt", sortDir: "desc", page: 1, limit: 10 },
	});
});

test("the review tab cannot request unverified or non-pending users via URL state", () => {
	const result = readUserFilters(new URLSearchParams("tab=review&status=active&verification=unverified&page=2&limit=20"));
	expect(result.query).toMatchObject({ status: "pending", verification: "verified", page: 2, limit: 20 });
	expect(writeUserFilters(result.tab, result.query).toString()).toBe("tab=review&page=2&limit=20");
});

test("round-trips composable filters and ignores invalid URL inputs", () => {
	const state = readUserFilters(new URLSearchParams("search=Ali&role=STAFF&status=active&verification=verified&sortBy=name&sortDir=asc&page=3&limit=50"));
	expect(readUserFilters(writeUserFilters(state.tab, state.query))).toEqual(state);
	expect(readUserFilters(new URLSearchParams("role=OWNER&limit=100&page=-1&sortBy=passwordHash&verification=other")).query).toMatchObject({ role: undefined, verification: undefined, limit: 10, page: 1, sortBy: "createdAt" });
});


test("preserves raw search input in the URL and normalizes only the API filter", () => {
	const params = writeUserFilters("users", { search: " Ali Reza ", role: "STAFF" });
	expect(readSearchInput(params)).toBe(" Ali Reza ");
	expect(readUserFilters(params).query.search).toBe("Ali Reza");
});

test("invitation tab and pagination survive URL round-trip", () => {
	const value = readUserFilters(new URLSearchParams("tab=invitations&page=2&limit=50"));
	expect(value.tab).toBe("invitations");
	expect(writeUserFilters(value.tab, value.query).toString()).toBe("tab=invitations&page=2&limit=50");
});
