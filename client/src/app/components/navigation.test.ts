import { expect, test } from "vitest";
import { navigationItems, usersNavigationItem, visibleNavigation } from "./navigation";

test("shows only shipped navigation routes in the first patch", () => {
	for (const role of ["ADMIN", "STAFF"] as const) {
		expect(visibleNavigation(role).map((item) => item.to)).toEqual(["/", "/stock"]);
	}
});

test("filters a future admin-only route before rendering navigation", () => {
	const items = [...navigationItems, usersNavigationItem];
	expect(visibleNavigation("ADMIN", items)).toContain(usersNavigationItem);
	expect(visibleNavigation("STAFF", items)).not.toContain(usersNavigationItem);
});
