import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";

import { seedInitialAdmin } from "../src/admin/seed.js";
import { createApp } from "../src/app.js";
import { RegistrationService } from "../src/auth/registration.js";
import { connectDatabase } from "../src/db/connect.js";
import { EmailDeliveryService } from "../src/email/delivery.js";
import {
	type EmailMessage,
	type EmailSender,
	MemoryEmailSender,
} from "../src/email/sender.js";
import { AuditEvent } from "../src/models/audit-event.js";
import { EmailDeliveryJob } from "../src/models/email-delivery-job.js";
import { EmailVerificationToken } from "../src/models/email-verification-token.js";
import { User } from "../src/models/user.js";
import { VerificationRateLimit } from "../src/models/verification-rate-limit.js";

const mongoUri =
	process.env.MONGODB_URI ??
	"mongodb://127.0.0.1:27017/inventory_app_test?replicaSet=rs0&directConnection=true";

before(async () => {
	await connectDatabase(mongoUri.replace("inventory_app?", "inventory_app_test?"));
});

after(async () => {
	await Promise.all([
		User.deleteMany({}),
		AuditEvent.deleteMany({}),
		EmailDeliveryJob.deleteMany({}),
		EmailVerificationToken.deleteMany({}),
		VerificationRateLimit.deleteMany({}),
	]);
	await mongoose.disconnect();
});

beforeEach(async () => {
	await Promise.all([
		User.deleteMany({}),
		AuditEvent.deleteMany({}),
		EmailDeliveryJob.deleteMany({}),
		EmailVerificationToken.deleteMany({}),
		VerificationRateLimit.deleteMany({}),
	]);
});

function testApplication(sender: EmailSender = new MemoryEmailSender()) {
	const delivery = new EmailDeliveryService(sender, "http://localhost:5173");
	const registrationService = new RegistrationService({
		delivery,
		rateLimitSecret: "registration-test-secret-at-least-32-chars",
	});
	return { app: createApp({ registrationService }), sender };
}

async function listen(app: ReturnType<typeof createApp>) {
	const server = app.listen(0, "127.0.0.1");
	await new Promise<void>((resolve) => server.once("listening", resolve));
	const address = server.address();
	assert.ok(address && typeof address === "object");
	return {
		baseUrl: `http://127.0.0.1:${address.port}`,
		close: () => new Promise<void>((resolve) => server.close(() => resolve())),
	};
}

const validRegistration = {
	name: "  خورشید حسینی  ",
	email: "  USER@Example.com ",
	password: "رمز عبور امن ۱۲۳۴",
	confirmPassword: "رمز عبور امن ۱۲۳۴",
	locale: "fa",
} as const;

test("registers, sends, verifies once, and preserves pending approval", async () => {
	const sender = new MemoryEmailSender();
	const { app } = testApplication(sender);
	const server = await listen(app);
	try {
		const registration = await fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(validRegistration),
		});
		assert.equal(registration.status, 202);
		const user = await User.findOne({ email: "user@example.com" }).select("+passwordHash");
		assert.ok(user);
		assert.equal(user.name, "خورشید حسینی");
		assert.equal(user.role, "STAFF");
		assert.equal(user.status, "pending");
		assert.equal(user.preferredLanguage, "fa");
		assert.match(user.passwordHash, /^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
		const hashParts = user.passwordHash.split("$");
		assert.equal(Buffer.from(hashParts[4] ?? "", "base64").byteLength, 16);
		assert.equal(Buffer.from(hashParts[5] ?? "", "base64").byteLength, 32);
		assert.equal(sender.messages.length, 1);
		assert.match(sender.messages[0]?.subject ?? "", /تأیید/);
		const url = sender.messages[0]?.text.match(/https?:\/\/\S+/)?.[0];
		assert.ok(url);
		const token = new URL(url).searchParams.get("token");
		assert.ok(token);

		const verified = await fetch(`${server.baseUrl}/api/v1/auth/email/verify`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ token }),
		});
		assert.equal(verified.status, 200);
		const updated = await User.findById(user._id);
		assert.ok(updated?.emailVerifiedAt);
		assert.equal(updated?.status, "pending");
		assert.equal(updated?.registrationExpiresAt, undefined);

		const replay = await fetch(`${server.baseUrl}/api/v1/auth/email/verify`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ token }),
		});
		assert.equal(replay.status, 409);
		const duplicate = await fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(validRegistration),
		});
		assert.equal(duplicate.status, 409);
		assert.deepEqual(
			(await AuditEvent.find({ subjectUserId: user._id }).sort({ createdAt: 1 })).map(
				(event) => event.type,
			),
			["USER_REGISTERED", "EMAIL_VERIFIED"],
		);
	} finally {
		await server.close();
	}
});

test("repeated unverified signup replaces only the link, not identity data", async () => {
	const sender = new MemoryEmailSender();
	const { app } = testApplication(sender);
	const server = await listen(app);
	try {
		const submit = (name: string, password: string) =>
			fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					...validRegistration,
					name,
					password,
					confirmPassword: password,
				}),
			});
		assert.equal((await submit("Original Name", "original secure password")).status, 202);
		const original = await User.findOne({ email: "user@example.com" }).select("+passwordHash");
		const firstUrl = sender.messages[0]?.text.match(/https?:\/\/\S+/)?.[0];
		assert.equal((await submit("Replacement Name", "replacement secure pass")).status, 202);
		const unchanged = await User.findOne({ email: "user@example.com" }).select("+passwordHash");
		const secondUrl = sender.messages[1]?.text.match(/https?:\/\/\S+/)?.[0];
		assert.equal(unchanged?.name, "Original Name");
		assert.equal(unchanged?.passwordHash, original?.passwordHash);
		assert.notEqual(firstUrl, secondUrl);
		const firstToken = new URL(firstUrl as string).searchParams.get("token");
		const replaced = await fetch(`${server.baseUrl}/api/v1/auth/email/verify`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ token: firstToken }),
		});
		assert.equal(replaced.status, 400);
	} finally {
		await server.close();
	}
});

test("an expired unverified registration releases its email", async () => {
	await User.create({
		name: "Expired Applicant",
		email: "user@example.com",
		passwordHash: "expired-password-hash",
		role: "STAFF",
		status: "pending",
		preferredLanguage: "en",
		registrationExpiresAt: new Date(Date.now() - 1_000),
	});
	const { app } = testApplication();
	const server = await listen(app);
	try {
		const response = await fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(validRegistration),
		});
		assert.equal(response.status, 202);
		assert.equal((await User.findOne({ email: "user@example.com" }))?.name, "خورشید حسینی");
		assert.equal(await User.countDocuments({ email: "user@example.com" }), 1);
	} finally {
		await server.close();
	}
});

test("expired verification links do not verify the Applicant", async () => {
	const sender = new MemoryEmailSender();
	const { app } = testApplication(sender);
	const server = await listen(app);
	try {
		await fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(validRegistration),
		});
		const url = sender.messages[0]?.text.match(/https?:\/\/\S+/)?.[0];
		const token = new URL(url as string).searchParams.get("token");
		await EmailVerificationToken.updateOne({}, { $set: { expiresAt: new Date(Date.now() - 1_000) } });
		const response = await fetch(`${server.baseUrl}/api/v1/auth/email/verify`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ token }),
		});
		assert.equal(response.status, 410);
		assert.equal((await User.findOne({ email: "user@example.com" }))?.emailVerifiedAt, undefined);
	} finally {
		await server.close();
	}
});

test("builds unique email and partial Telegram identity indexes", async () => {
	await User.syncIndexes();
	const indexes = await User.collection.indexes();
	const emailIndex = indexes.find((index) => index.key.email === 1);
	const telegramIndex = indexes.find((index) => index.key.telegramUserId === 1);
	assert.equal(emailIndex?.unique, true);
	assert.equal(telegramIndex?.unique, true);
	assert.deepEqual(telegramIndex?.partialFilterExpression, {
		telegramUserId: { $type: "string" },
	});
});

test("rejects role injection and creates only one user under concurrency", async () => {
	const { app } = testApplication();
	const server = await listen(app);
	try {
		const injected = await fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ ...validRegistration, role: "ADMIN" }),
		});
		assert.equal(injected.status, 400);

		const submit = () =>
			fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(validRegistration),
			});
		const responses = await Promise.all([submit(), submit()]);
		assert.ok(responses.every((response) => [202, 409].includes(response.status)));
		assert.equal(await User.countDocuments({ email: "user@example.com" }), 1);
	} finally {
		await server.close();
	}
});

test("resend is generic and enforces three sends per hour", async () => {
	const sender = new MemoryEmailSender();
	const { app } = testApplication(sender);
	const server = await listen(app);
	try {
		await fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(validRegistration),
		});
		for (let index = 0; index < 4; index += 1) {
			const response = await fetch(`${server.baseUrl}/api/v1/auth/email/resend`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email: index === 3 ? "unknown@example.com" : "user@example.com" }),
			});
			assert.equal(response.status, 202);
		}
		assert.equal(sender.messages.length, 3);
	} finally {
		await server.close();
	}
});

test("a failed mail send keeps registration and schedules retry", async () => {
	class FailingSender implements EmailSender {
		async send(_message: EmailMessage) {
			throw new Error("SMTP unavailable");
		}
	}
	const { app } = testApplication(new FailingSender());
	const server = await listen(app);
	try {
		const response = await fetch(`${server.baseUrl}/api/v1/auth/register/email`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(validRegistration),
		});
		assert.equal(response.status, 202);
		assert.equal(await User.countDocuments(), 1);
		const job = await EmailDeliveryJob.findOne();
		assert.equal(job?.status, "pending");
		assert.equal(job?.attempts, 1);
		assert.equal(job?.lastErrorCode, "DELIVERY_FAILED");
	} finally {
		await server.close();
	}
});

test("initial Admin seed is explicit and idempotent", async () => {
	const input = {
		name: "First Admin",
		email: "admin@example.com",
		password: "a secure admin password",
		preferredLanguage: "en" as const,
	};
	assert.equal(await seedInitialAdmin(input), "created");
	assert.equal(await seedInitialAdmin(input), "already-exists");
	assert.equal(await User.countDocuments({ role: "ADMIN", status: "active" }), 1);
	assert.equal(await AuditEvent.countDocuments({ type: "INITIAL_ADMIN_PROVISIONED" }), 1);
});
