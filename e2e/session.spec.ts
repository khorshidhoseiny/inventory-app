import { expect, test } from "@playwright/test";
import mongoose from "mongoose";

import { seedInitialAdmin } from "../server/src/admin/seed.js";
import { connectDatabase } from "../server/src/db/connect.js";
import { AuditEvent } from "../server/src/models/audit-event.js";
import { LoginAttempt } from "../server/src/models/login-attempt.js";
import { RefreshSession } from "../server/src/models/refresh-session.js";
import { User } from "../server/src/models/user.js";

const mongoUri =
	"mongodb://127.0.0.1:27017/inventory_app_e2e?replicaSet=rs0&directConnection=true";

test("seeded Admin signs in, restores through refresh, and logs out", async ({
	page,
	context,
}) => {
	if (mongoose.connection.readyState === 0) await connectDatabase(mongoUri);
	await Promise.all([
		User.deleteMany({}),
		AuditEvent.deleteMany({}),
		LoginAttempt.deleteMany({}),
		RefreshSession.deleteMany({}),
	]);
	await seedInitialAdmin({
		name: "Browser Admin",
		email: "admin@example.com",
		password: "correct horse battery staple",
		preferredLanguage: "en",
	});

	await page.goto("/stock");
	await expect(page).toHaveURL(/\/login$/);
	await page.getByLabel("Email").fill("admin@example.com");
	await page.getByLabel("Password").fill("correct horse battery staple");
	await page.locator('form button[type="submit"]').click();
	await expect(page).toHaveURL(/\/stock$/);
	await expect(page.getByRole("heading", { name: "Stock" })).toBeVisible();

	// T-006A: shared shell behavior for a real authenticated session.
	await page.setViewportSize({ width: 1280, height: 800 });
	await expect(page.getByRole("navigation", { name: "Navigation" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Stock" })).toHaveAttribute("aria-current", "page");
	await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
	await page.getByRole("button", { name: "Collapse sidebar" }).click();
	await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
	await page.reload();
	await expect(page.getByRole("button", { name: "Expand sidebar" })).toBeVisible();
	await page.getByRole("button", { name: "Expand sidebar" }).click();

	await page.setViewportSize({ width: 375, height: 800 });
	await page.getByRole("button", { name: "Open navigation" }).click();
	const mobileMenu = page.getByRole("dialog", { name: "Navigation" });
	await expect(mobileMenu).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(mobileMenu).not.toBeVisible();
	await expect(page.getByRole("button", { name: "Open navigation" })).toBeFocused();
	await page.getByRole("button", { name: "فارسی" }).click();
	await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
	await page.getByRole("button", { name: "باز کردن منو" }).click();
	const rtlMenu = page.getByRole("dialog", { name: "ناوبری" });
	await expect(rtlMenu).toBeVisible();
	const bounds = await rtlMenu.boundingBox();
	expect(bounds).not.toBeNull();
	expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeCloseTo(375, 0);
	await rtlMenu.getByRole("link", { name: "موجودی" }).click();
	await expect(rtlMenu).not.toBeVisible();
	await page.getByRole("button", { name: "English" }).click();
	await page.setViewportSize({ width: 1280, height: 800 });

	const cookies = await context.cookies();
	const access = cookies.find((cookie) => cookie.name === "inventory_access");
	const refresh = cookies.find((cookie) => cookie.name === "inventory_refresh");
	expect(access?.httpOnly).toBe(true);
	expect(refresh?.httpOnly).toBe(true);
	expect(access?.sameSite).toBe("Lax");
	expect(refresh?.sameSite).toBe("Strict");
	expect(refresh).toBeTruthy();
	const secondTab = await context.newPage();
	await context.clearCookies();
	await context.addCookies([refresh as NonNullable<typeof refresh>]);
	await Promise.all([page.reload(), secondTab.goto("/stock")]);
	await expect(page.getByRole("heading", { name: "Stock" })).toBeVisible();
	await expect(secondTab.getByRole("heading", { name: "Stock" })).toBeVisible();
	await expect
		.poll(() => RefreshSession.countDocuments({ revokedAt: { $exists: false } }))
		.toBe(1);
	await expect
		.poll(() =>
			context
				.cookies()
				.then((items) =>
					items.some((item) => item.name === "inventory_access"),
				),
		)
		.toBe(true);
	await secondTab.close();

	await page.getByRole("button", { name: "Account menu" }).click();
	await page.getByRole("button", { name: "Sign out" }).click();
	await expect(page).toHaveURL(/\/login$/);
	await expect
		.poll(() => RefreshSession.countDocuments({ revokedAt: { $exists: true } }))
		.toBe(1);
	await expect
		.poll(() => AuditEvent.countDocuments({ type: "USER_LOGOUT" }))
		.toBe(1);

	await Promise.all([
		User.deleteMany({}),
		AuditEvent.deleteMany({}),
		LoginAttempt.deleteMany({}),
		RefreshSession.deleteMany({}),
	]);
	await mongoose.disconnect();
});
