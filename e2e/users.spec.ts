import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import { seedInitialAdmin } from "../server/src/admin/seed.js";
import { connectDatabase } from "../server/src/db/connect.js";
import { AuditEvent } from "../server/src/models/audit-event.js";
import { EmailDeliveryJob } from "../server/src/models/email-delivery-job.js";
import { LoginAttempt } from "../server/src/models/login-attempt.js";
import { RefreshSession } from "../server/src/models/refresh-session.js";
import { User } from "../server/src/models/user.js";
import { hashPassword } from "../server/src/security/password.js";

const mongoUri = "mongodb://127.0.0.1:27017/inventory_app_e2e?replicaSet=rs0&directConnection=true";
const password = "test-only correct horse battery staple";
async function clean() {
	await Promise.all([User.deleteMany({}), EmailDeliveryJob.deleteMany({}), AuditEvent.deleteMany({}), LoginAttempt.deleteMany({}), RefreshSession.deleteMany({})]);
}

test("Admin users browser-to-database read path and Staff denial", async ({ page, context }) => {
	await connectDatabase(mongoUri);
	try {
		await clean();
		await seedInitialAdmin({ name: "Browser Admin", email: "admin@example.com", password, preferredLanguage: "en" });
		const passwordHash = await hashPassword(password);
		await User.insertMany([
			{ name: "Verified Applicant", email: "verified@example.com", passwordHash, role: "STAFF", status: "pending", preferredLanguage: "en", emailVerifiedAt: new Date() },
			{ name: "Unverified Applicant", email: "unverified@example.com", passwordHash, role: "STAFF", status: "pending", preferredLanguage: "en" },
			{ name: "Browser Staff", email: "staff@example.com", passwordHash, role: "STAFF", status: "active", preferredLanguage: "en", emailVerifiedAt: new Date() },
		]);
		await page.goto("/users");
		await expect(page).toHaveURL(/\/login$/);
		await page.getByLabel("Email").fill("admin@example.com");
		await page.getByLabel("Password").fill(password);
		await page.locator('form button[type="submit"]').click();
		await expect(page).toHaveURL(/\/users$/);
		await expect(page.getByRole("heading", { name: "User management" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Users" })).toBeVisible();
		await expect(page.getByRole("table").getByText("Unverified Applicant", { exact: true })).toBeVisible();
		await expect(page.getByRole("button", { name: /Total users 4/ })).toBeVisible();
		await page.getByRole("button", { name: /Review queue/ }).click();
		await expect(page).toHaveURL(/tab=review/);
		await expect(page.getByRole("table").getByText("Verified Applicant", { exact: true })).toBeVisible();
		await expect(page.getByRole("table").getByText("Unverified Applicant", { exact: true })).toHaveCount(0);
		await page.getByRole("button", { name: "Actions for Verified Applicant" }).click();
		await page.getByRole("menuitem", { name: "View details" }).click();
		await expect(page.getByRole("dialog", { name: "User details" })).toBeVisible();
		await expect(page.getByRole("dialog").getByText("verified@example.com", { exact: true }).first()).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(page.getByRole("dialog", { name: "User details" })).toHaveCount(0);
		await page.getByRole("table").getByRole("button", { name: "Approve", exact: true }).click();
		await page.getByRole("dialog", { name: "Approve" }).getByRole("button", { name: "Approve", exact: true }).click();
		await expect(page.getByText("No applications to review", { exact: true })).toBeVisible();
		await expect.poll(async () => (await User.findOne({ email: "verified@example.com" }))?.status).toBe("active");
		await page.getByRole("button", { name: "All users", exact: true }).click();
		await page.getByRole("searchbox", { name: "Search by name or email" }).fill("staff@example.com");
		await expect(page).toHaveURL(/search=staff%40example.com/);
		await expect(page.getByRole("table").getByText("Browser Staff", { exact: true })).toBeVisible();
		await expect(page.getByRole("table").getByText("Verified Applicant", { exact: true })).toHaveCount(0);
		await page.getByRole("button", { name: "Account menu" }).click();
		await page.getByRole("button", { name: "Sign out" }).click();
		await expect(page).toHaveURL(/\/login$/);
		await page.getByLabel("Email").fill("staff@example.com");
		await page.getByLabel("Password").fill(password);
		await page.locator('form button[type="submit"]').click();
		await expect(page).not.toHaveURL(/\/login$/);
		await page.goto("/users");
		await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
		await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
		const forbidden = await context.request.get("/api/v1/users");
		expect(forbidden.status()).toBe(403);
	} finally {
		await clean();
		await mongoose.disconnect();
	}
});
