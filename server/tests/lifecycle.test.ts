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
const password = "test-only lifecycle password";
let passwordHash = "";
let now = new Date();
let service: SessionService;
let base = "";
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;

async function clean() {
	await Promise.all([User.deleteMany({}), AuditEvent.deleteMany({}), EmailDeliveryJob.deleteMany({}), RefreshSession.deleteMany({}), LoginAttempt.deleteMany({})]);
}
before(async () => {
	await mongoose.connect(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true", { dbName: "inventory_app_lifecycle_test", serverSelectionTimeoutMS: 3000 });
	passwordHash = await hashPassword(password);
	service = new SessionService({ secret: "lifecycle-test-session-signing-secret-only", rateLimitSecret: "lifecycle-test-rate-limit-secret-only", now: () => now });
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
	return User.create({ name: "Lifecycle test", email, passwordHash, status, role, preferredLanguage, ...(verified ? { emailVerifiedAt: new Date() } : {}) });
}
async function signIn(email: string) {
	const pair = await service.login({ email, password }, "127.0.0.1");
	return { cookie: `inventory_access=${pair.accessToken}`, csrf: await service.createCsrfToken(pair.accessToken), ...pair };
}
type Auth = Awaited<ReturnType<typeof signIn>>;
function request(id: string, path: string, auth?: Auth, body?: object, csrf = auth?.csrf) {
	return fetch(`${base}/api/v1/users/${id}/${path}`, { method: body === undefined ? "GET" : path === "role" ? "PATCH" : "POST", headers: { Origin: origin, ...(auth ? { Cookie: auth.cookie } : {}), ...(csrf ? { "X-CSRF-Token": csrf } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
}

test("authorization, strict payload, proof and self protection", async () => {
	const admin = await createUser("admin@example.com", "active", "ADMIN");
	const staff = await createUser("staff@example.com", "active");
	const unverified = await createUser("unverified@example.com", "active", "STAFF", false);
	const pending = await createUser("pending@example.com");
	const auth = await signIn(admin.email);
	const other = await signIn(staff.email);
	const id = String(staff._id);
	assert.equal((await request(id, "suspend", undefined, {})).status, 401);
	assert.equal((await request(id, "suspend", other, {})).status, 403);
	assert.equal((await request(id, "suspend", auth, {}, "invalid")).status, 403);
	assert.equal((await request(id, "role", auth, { role: "ADMIN", email: "changed@example.com" })).status, 400);
	assert.equal((await request(String(admin._id), "role", auth, { role: "STAFF" })).status, 403);
	assert.equal((await request(String(admin._id), "suspend", auth, {})).status, 403);
	assert.equal((await request(String(admin._id), "revoke-sessions", auth, {})).status, 403);
	assert.equal((await request(String(unverified._id), "role", auth, { role: "ADMIN" })).status, 409);
	assert.equal((await request(String(pending._id), "suspend", auth, {})).status, 409);
	now = new Date(now.getTime() + 11 * 60_000);
	const stale = await request(id, "role", auth, { role: "ADMIN" });
	assert.equal(stale.status, 403); assert.equal((await stale.json()).error.code, "PASSWORD_REAUTH_REQUIRED");
	const wrong = await request(id, "role", auth, { role: "ADMIN", password: "wrong" });
	assert.equal((await wrong.json()).error.code, "INVALID_REAUTH_PASSWORD");
	assert.equal((await request(id, "role", auth, { role: "ADMIN", password })).status, 200);
	assert.equal((await User.findById(id)).role, "ADMIN");
	await assert.rejects(service.currentUser(other.accessToken), { code: "AUTH_REQUIRED" });
	await assert.rejects(service.refresh(other.refreshToken, other.csrf), { code: "AUTH_REQUIRED" });
});

test("lifecycle revokes every family, never restores old tokens, queues localized email and preserves role/status on manual revoke", async () => {
	const admin = await createUser("admin@example.com", "active", "ADMIN");
	const staff = await createUser("staff@example.com", "active", "STAFF", true, "fa");
	const auth = await signIn(admin.email);
	const old = await signIn(staff.email);
	const second = await signIn(staff.email);
	const id = String(staff._id);
	const suspension = await request(id, "suspend", auth, {});
	assert.equal(suspension.status, 200); assert.equal((await suspension.json()).data.revokedSessions, 2);
	for (const pair of [old, second]) {
		await assert.rejects(service.currentUser(pair.accessToken), { code: "AUTH_REQUIRED" });
		await assert.rejects(service.refresh(pair.refreshToken, pair.csrf), { code: "AUTH_REQUIRED" });
	}
	await assert.rejects(service.login({ email: staff.email, password }, "127.0.0.2"), { code: "ACCOUNT_SUSPENDED" });
	const job = await EmailDeliveryJob.findOne({ userId: id, kind: "ACCOUNT_SUSPENDED" }); assert.ok(job);
	const failing = new EmailDeliveryService({ send: async () => { throw new Error("test SMTP failure"); } }, origin);
	for (let i = 0; i < 4; i++) {
		await EmailDeliveryJob.updateOne({ _id: job._id }, { $set: { nextAttemptAt: new Date(0) } });
		await failing.deliver(job._id);
	}
	assert.equal((await EmailDeliveryJob.findById(job._id)).status, "failed");
	assert.equal((await User.findById(id)).status, "suspended");
	assert.equal((await request(id, "review-notification/retry", auth, { jobId: String(job._id) })).status, 200);
	const sender = new MemoryEmailSender();
	await new EmailDeliveryService(sender, origin).deliver(job._id);
	assert.match(sender.messages[0].text, /تعلیق/);
	assert.equal(await AuditEvent.countDocuments({ subjectUserId: id, type: "USER_SUSPENDED" }), 1);
	assert.equal((await request(id, "reactivate", auth, {})).status, 200);
	await assert.rejects(service.currentUser(old.accessToken), { code: "AUTH_REQUIRED" });
	const next = await signIn(staff.email);
	assert.equal((await request(id, "role", auth, { role: "ADMIN" })).status, 200);
	await assert.rejects(service.currentUser(next.accessToken), { code: "AUTH_REQUIRED" });
	const promoted = await signIn(staff.email);
	assert.equal(promoted.user.role, "ADMIN");
	assert.equal((await request(id, "role", auth, { role: "STAFF" })).status, 200);
	await assert.rejects(service.currentUser(promoted.accessToken), { code: "AUTH_REQUIRED" });
	const demoted = await signIn(staff.email);
	const count = await EmailDeliveryJob.countDocuments({ userId: id });
	assert.equal((await request(id, "revoke-sessions", auth, {})).status, 200);
	await assert.rejects(service.currentUser(demoted.accessToken), { code: "AUTH_REQUIRED" });
	assert.equal(await EmailDeliveryJob.countDocuments({ userId: id }), count);
	const final = await User.findById(id); assert.equal(final.status, "active"); assert.equal(final.role, "STAFF");
	assert.equal((await signIn(staff.email)).user.role, "STAFF");
});

test("concurrent mutual suspension and demotion cannot leave zero active Admins", async () => {
	const a = await createUser("a@example.com", "active", "ADMIN");
	const b = await createUser("b@example.com", "active", "ADMIN");
	const authA = await signIn(a.email);
	const authB = await signIn(b.email);
	const results = await Promise.all([
		request(String(b._id), "suspend", authA, {}),
		request(String(a._id), "role", authB, { role: "STAFF" }),
	]);
	assert.equal(results.filter((r) => r.status === 200).length, 1);
	assert.ok(results.some((r) => [401, 403, 409].includes(r.status)));
	assert.equal(await User.countDocuments({ role: "ADMIN", status: "active" }), 1);
	assert.equal(await AuditEvent.countDocuments({ type: { $in: ["USER_SUSPENDED", "USER_DEMOTED"] } }), 1);
});
