import { expect, test } from "@playwright/test";
import mongoose from "mongoose";
import { StaffInvitation } from "../server/src/models/staff-invitation.js";
import { User } from "../server/src/models/user.js";
import { EmailDeliveryJob } from "../server/src/models/email-delivery-job.js";
import { RefreshSession } from "../server/src/models/refresh-session.js";
import { AuditEvent } from "../server/src/models/audit-event.js";
import { EmailIdentity } from "../server/src/invitations/identity.js";
import { hashPassword } from "../server/src/security/password.js";
import { hashToken } from "../server/src/security/token.js";

const password = "test-only invitation browser password";
test("Admin invites Staff; recipient sets password and is signed in without review", async ({ page, browser, request }) => {
	const stamp = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
	const adminEmail = `invite-admin-${stamp}@example.com`;
	const email = `invited-${stamp}@example.com`;
	await mongoose.connect("mongodb://127.0.0.1:27017/inventory_app_e2e?replicaSet=rs0&directConnection=true");
	const recipient = await browser.newContext();
	try {
		await User.create({ name: "Invitation Admin", email: adminEmail, passwordHash: await hashPassword(password), role: "ADMIN", status: "active", preferredLanguage: "en", emailVerifiedAt: new Date() });
		await page.goto("/users");
		await page.getByLabel("Email").fill(adminEmail);
		await page.getByLabel("Password").fill(password);
		await page.locator('form button[type="submit"]').click();
		await expect(page).toHaveURL(/\/users$/);
		await page.getByRole("button", { name: "Invitations", exact: true }).click();
		await page.getByRole("button", { name: "Invite Staff", exact: true }).click();
		const dialog = page.getByRole("dialog");
		await dialog.getByLabel("Name").fill("Invited Staff");
		await dialog.getByLabel("Email").fill(email);
		await dialog.getByRole("button", { name: "Invite Staff", exact: true }).click();
		await expect(page.getByRole("table").getByText(email, { exact: true })).toBeVisible();
		let link = "";
		await expect.poll(async () => {
			const response = await request.get(`/api/v1/testing/emails/latest?recipient=${encodeURIComponent(email)}`);
			if (!response.ok()) return false;
			link = (await response.json()).data.text.match(/https?:\/\/\S+/)?.[0] ?? "";
			return Boolean(link);
		}, { timeout: 45_000 }).toBe(true);
		const invitedPage = await recipient.newPage();
		await invitedPage.goto(link);
		await expect(invitedPage.getByLabel("Name")).toHaveValue("Invited Staff");
		await expect(invitedPage.getByLabel("Email")).toHaveValue(email);
		await invitedPage.getByLabel("Password", { exact: true }).fill(password);
		await invitedPage.getByLabel("Confirm password", { exact: true }).fill(password);
		await invitedPage.getByRole("button", { name: "Accept Staff invitation" }).click();
		await expect(invitedPage).not.toHaveURL(/accept-invitation/);
		const me = await recipient.request.get("http://localhost:5173/api/v1/auth/me");
		expect(me.status()).toBe(200);
		expect((await me.json()).data.user).toMatchObject({ email, role: "STAFF", status: "active" });
		await expect.poll(async () => (await StaffInvitation.findOne({ email }))?.acceptedAt != null).toBe(true);
	} finally {
		await recipient.close();
		const users = await User.find({ email: { $in: [email, adminEmail] } });
		const ids = users.map((user) => user._id);
		const invites = await StaffInvitation.find({ email });
		await Promise.all([
			RefreshSession.deleteMany({ userId: { $in: ids } }),
			AuditEvent.deleteMany({ $or: [{ actorUserId: { $in: ids } }, { subjectUserId: { $in: ids } }] }),
			EmailDeliveryJob.deleteMany({ invitationId: { $in: invites.map((invite) => invite._id) } }),
			StaffInvitation.deleteMany({ email }),
			EmailIdentity.deleteOne({ _id: hashToken(email) }),
			User.deleteMany({ _id: { $in: ids } }),
		]);
		await mongoose.disconnect();
	}
});
