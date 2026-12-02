import { expect, test } from "vitest";
import { navigationItems, usersNavigationItem, visibleNavigation } from "./navigation";

test("includes the shipped Users page only for Admin", () => {
	expect(visibleNavigation("ADMIN").map((item) => item.to)).toEqual(["/", "/stock", "/users"]);
	expect(visibleNavigation("STAFF").map((item) => item.to)).toEqual(["/", "/stock"]);
	expect(navigationItems).toContain(usersNavigationItem);
});
