import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { SessionService } from "../src/auth/session.js";
import { EmailDeliveryService } from "../src/email/delivery.js";
import { MemoryEmailSender } from "../src/email/sender.js";
import { AuditEvent } from "../src/models/audit-event.js";
import { EmailDeliveryJob } from "../src/models/email-delivery-job.js";
import { LoginAttempt } from "../src/models/login-attempt.js";
import { RefreshSession } from "../src/models/refresh-session.js";
import { User } from "../src/models/user.js";
import { hashPassword } from "../src/security/password.js";

const origin = "http://localhost:5173";
const password = "test-only review password";
let passwordHash = "";
let now = new Date();
let service: SessionService;
let base = "";
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;

async function clean() {
	await Promise.all([User.deleteMany({}), AuditEvent.deleteMany({}), EmailDeliveryJob.deleteMany({}), RefreshSession.deleteMany({}), LoginAttempt.deleteMany({})]);
}
before(async () => {
	await mongoose.connect(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true", { dbName: "inventory_app_review_test", serverSelectionTimeoutMS: 3000 });
	passwordHash = await hashPassword(password);
	service = new SessionService({ secret: "review-test-session-signing-secret-only", rateLimitSecret: "review-test-rate-limit-secret-only", now: () => now });
	server = createApp({ sessionService: service, allowedOrigin: origin }).listen(0, "127.0.0.1");
	await new Promise<void>((resolve) => server.once("listening", resolve));
	const address = server.address(); assert.ok(address && typeof address === "object");
	base = `http://127.0.0.1:${address.port}`;
});
beforeEach(async () => { now = new Date(); await clean(); });
after(async () => {
	if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
	if (mongoose.connection.readyState === 1) { await clean(); await mongoose.disconnect(); }
});

async function createUser(email: string, status = "pending", role = "STAFF", verified = true, preferredLanguage = "en") {
	return User.create({ name: "Review test", email, passwordHash, status, role, preferredLanguage, ...(verified ? { emailVerifiedAt: new Date() } : {}) });
}
async function signIn(email: string) {
	const pair = await service.login({ email, password }, "127.0.0.1");
	return { cookie: `inventory_access=${pair.accessToken}`, csrf: await service.createCsrfToken(pair.accessToken) };
}
type Auth = Awaited<ReturnType<typeof signIn>>;
function request(id: string, path: string, auth?: Auth, body?: object, csrf = auth?.csrf) {
	return fetch(`${base}/api/v1/users/${id}/${path}`, { method: body === undefined ? "GET" : "POST", headers: { Origin: origin, ...(auth ? { Cookie: auth.cookie } : {}), ...(csrf ? { "X-CSRF-Token": csrf } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
}

test("review enforces Admin, CSRF, eligibility, strict fields, and a recent password", async () => {
	await createUser("admin@example.com", "active", "ADMIN");
	await createUser("staff@example.com", "active");
	const unverified = await createUser("unverified@example.com", "pending", "STAFF", false);
	const pending = await createUser("pending@example.com");
	const admin = await signIn("admin@example.com");
	const staff = await signIn("staff@example.com");
	const id = String(pending._id);
	assert.equal((await request(id, "approve", undefined, {})).status, 401);
	assert.equal((await request(id, "approve", staff, {})).status, 403);
	assert.equal((await request(id, "approve", admin, {}, "invalid")).status, 403);
	assert.equal((await request(id, "approve", admin, { email: "changed@example.com" })).status, 400);
	assert.equal((await request(String(unverified._id), "approve", admin, {})).status, 409);
	now = new Date(now.getTime() + 11 * 60_000);
	const stale = await request(id, "approve", admin, {});
	assert.equal(stale.status, 403); assert.equal((await stale.json()).error.code, "PASSWORD_REAUTH_REQUIRED");
	const wrong = await request(id, "approve", admin, { password: "wrong" });
	assert.equal((await wrong.json()).error.code, "INVALID_REAUTH_PASSWORD");
	assert.equal((await request(id, "approve", admin, { password })).status, 200);
	assert.equal((await User.findById(id)).status, "active");
	assert.equal(await AuditEvent.countDocuments({ subjectUserId: id, type: "USER_APPROVED" }), 1);
	assert.equal(await EmailDeliveryJob.countDocuments({ userId: id, kind: "REVIEW_APPROVED" }), 1);
	assert.equal((await request(id, "approve", admin, {})).status, 409);
	assert.equal((await service.login({ email: pending.email, password }, "127.0.0.2")).user.role, "STAFF");
});

test("concurrent decisions commit one audit and one email; SMTP failure never rolls back the decision", async () => {
	await createUser("admin@example.com", "active", "ADMIN");
	const pending = await createUser("pending@example.com", "pending", "STAFF", true, "fa");
	const auth = await signIn("admin@example.com");
	const id = String(pending._id);
	const responses = await Promise.all([request(id, "reject", auth, { reason: "Internal review note" }), request(id, "reject", auth, { reason: "Another note" })]);
	assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
	assert.equal((await User.findById(id)).status, "rejected");
	assert.equal(await AuditEvent.countDocuments({ subjectUserId: id, type: "USER_REJECTED" }), 1);
	const job = await EmailDeliveryJob.findOne({ userId: id }); assert.ok(job);
	const failing = new EmailDeliveryService({ send: async () => { throw new Error("test SMTP error"); } }, origin);
	for (let attempt = 0; attempt < 4; attempt++) {
		await EmailDeliveryJob.updateOne({ _id: job._id }, { $set: { nextAttemptAt: new Date(0) } });
		await failing.deliver(job._id);
	}
	assert.equal((await EmailDeliveryJob.findById(job._id)).status, "failed");
	assert.equal((await User.findById(id)).status, "rejected");
	const notification = await request(id, "review-notification", auth);
	const body = await notification.json(); assert.equal(body.data.notification.status, "failed");
	assert.equal(body.data.notification.attempts, 4);
	assert.deepEqual(Object.keys(body.data.notification).sort(), ["attempts", "id", "kind", "sentAt", "status"]);
	const retries = await Promise.all([request(id, "review-notification/retry", auth, { jobId: String(job._id) }), request(id, "review-notification/retry", auth, { jobId: String(job._id) })]);
	assert.deepEqual(retries.map((r) => r.status).sort(), [200, 409]);
	const sender = new MemoryEmailSender();
	await new EmailDeliveryService(sender, origin).deliver(job._id);
	assert.equal(sender.messages.length, 1);
	assert.match(sender.messages[0].text, /پذیرفته نشد/);
	assert.doesNotMatch(sender.messages[0].text, /Internal review note|Another note|\/login/);
	assert.equal(await EmailDeliveryJob.countDocuments({ userId: id }), 1);
	assert.equal(await AuditEvent.countDocuments({ subjectUserId: id, type: "USER_REJECTED" }), 1);
	await assert.rejects(service.login({ email: pending.email, password }, "127.0.0.2"), { code: "ACCOUNT_REJECTED" });
});

test("reopen keeps the same identity and cancels the superseded unsent review email", async () => {
	await createUser("admin@example.com", "active", "ADMIN");
	const pending = await createUser("pending@example.com");
	const auth = await signIn("admin@example.com");
	const id = String(pending._id);
	assert.equal((await request(id, "reject", auth, {})).status, 200);
	const job = await EmailDeliveryJob.findOne({ userId: id }); assert.ok(job);
	assert.equal((await request(id, "reopen", auth, {})).status, 200);
	assert.equal((await User.findById(id)).status, "pending");
	assert.equal((await EmailDeliveryJob.findById(job._id)).status, "cancelled");
	assert.equal(await EmailDeliveryJob.countDocuments({ userId: id }), 1);
	assert.equal((await request(id, "review-notification/retry", auth, { jobId: String(job._id) })).status, 409);
	assert.equal((await request(id, "approve", auth, {})).status, 200);
	const sender = new MemoryEmailSender();
	await new EmailDeliveryService(sender, origin).deliverDue();
	assert.equal(sender.messages.length, 1);
	assert.match(sender.messages[0].text, /http:\/\/localhost:5173\/login/);
	assert.equal(await User.countDocuments({ email: pending.email }), 1);
});
