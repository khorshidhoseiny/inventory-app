import { expect, test } from "@playwright/test";
import mongoose from "mongoose";

const mongoUri =
	"mongodb://127.0.0.1:27017/inventory_app_e2e?replicaSet=rs0&directConnection=true";

test("email registration reaches verified pending state", async ({ page, request }) => {
	const email = `browser-${Date.now()}@example.com`;
	if (mongoose.connection.readyState === 0) await mongoose.connect(mongoUri);
	await mongoose.connection.collection("verificationratelimits").deleteMany({});

	await page.goto("/register");
	await page.getByLabel("Name").fill("Browser Applicant");
	await page.getByLabel("Email").fill(email);
	await page.getByLabel("Password", { exact: true }).fill("a secure browser password");
	await page.getByLabel("Confirm password").fill("a secure browser password");
	await page.getByRole("button", { name: "Create account" }).click();
	await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

	const mailResponse = await request.get(
		`/api/v1/testing/emails/latest?recipient=${encodeURIComponent(email)}`,
	);
	expect(mailResponse.status()).toBe(200);
	const mail = (await mailResponse.json()) as { data: { text: string } };
	const verificationUrl = mail.data.text.match(/https?:\/\/\S+/)?.[0];
	expect(verificationUrl).toBeTruthy();
	await page.goto(verificationUrl as string);
	await expect(page.getByRole("heading", { name: "Email verified" })).toBeVisible();
	await expect(page.getByRole("status")).toHaveText(
		"Your request is awaiting Admin approval.",
	);

	const user = await mongoose.connection.collection("users").findOne({ email });
	expect(user).toMatchObject({
		name: "Browser Applicant",
		role: "STAFF",
		status: "pending",
		preferredLanguage: "en",
	});
	expect(user?.emailVerifiedAt).toBeInstanceOf(Date);
	expect(user?.passwordHash).toMatch(/^\$argon2id\$/);

	await Promise.all([
		mongoose.connection.collection("users").deleteMany({ email }),
		mongoose.connection.collection("verificationratelimits").deleteMany({}),
		mongoose.connection.collection("auditevents").deleteMany({ subjectUserId: user?._id }),
		mongoose.connection.collection("emaildeliveryjobs").deleteMany({ userId: user?._id }),
		mongoose.connection.collection("emailverificationtokens").deleteMany({ userId: user?._id }),
	]);
	await mongoose.disconnect();
});
