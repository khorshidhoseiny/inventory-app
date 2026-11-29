import { test, expect } from "@playwright/test";
for (const width of [375, 1280]) {
	test(`shell and API at width ${width}`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto("/");
		await expect(page.getByRole("status")).toHaveText("Connected");
		await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
		await page.getByRole("button", { name: "فارسی" }).click();
		await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
		await expect(page.locator("html")).toHaveAttribute("lang", "fa");
		await page.getByRole("button", { name: "پوستهٔ تیره" }).click();
		await page.getByRole("link", { name: "موجودی" }).click();
		await expect(
			page.getByRole("heading", { name: "ورود لازم است" }),
		).toBeVisible();
		await page.reload();
		await expect(page.locator("html")).toHaveClass(/dark/);
		await page.getByRole("button", { name: "English" }).click();
		await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
		await page.route("**/api/v1/health", (route) =>
			route.fulfill({ status: 503, body: "private diagnostic" }),
		);
		await page.reload();
		await page.getByRole("link", { name: "Overview" }).click();
		await expect(page.getByRole("status")).toHaveText("Service unavailable");
		await page.unroute("**/api/v1/health");
		await page.getByRole("button", { name: "Try again" }).click();
		await expect(page.getByRole("status")).toHaveText("Connected");
	});
}
