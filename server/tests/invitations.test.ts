import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { SessionService } from "../src/auth/session.js";
import { RegistrationService } from "../src/auth/registration.js";
import { EmailDeliveryService } from "../src/email/delivery.js";
import { MemoryEmailSender } from "../src/email/sender.js";
import { InvitationService } from "../src/invitations/service.js";
import { EmailIdentity } from "../src/invitations/identity.js";
import { StaffInvitation } from "../src/models/staff-invitation.js";
import { EmailDeliveryJob } from "../src/models/email-delivery-job.js";
import { User } from "../src/models/user.js";
import { AuditEvent } from "../src/models/audit-event.js";
import { RefreshSession } from "../src/models/refresh-session.js";
import { hashPassword } from "../src/security/password.js";
import { hashToken } from "../src/security/token.js";
const origin = "http://localhost:5173";
const secret = "invitation-integration-test-only-secret";
const password = "invitation test password";
let clock = new Date();
let sender: MemoryEmailSender;
let delivery: EmailDeliveryService;
let sessions: SessionService;
let invitations: InvitationService;
let registration: RegistrationService;
let server: ReturnType<ReturnType<typeof createApp>["listen"]>;
let base: string;
let actor: { id: string; sessionId: string };
let cookie: string;
let csrf: string;
async function clean() {
	await Promise.all([StaffInvitation.deleteMany({}), EmailIdentity.deleteMany({}), User.deleteMany({}), AuditEvent.deleteMany({}), EmailDeliveryJob.deleteMany({}), RefreshSession.deleteMany({})]);
}
before(async () => {
	await mongoose.connect(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true", { dbName: "inventory_app_invitation_test", serverSelectionTimeoutMS: 3000 });
	await Promise.all([StaffInvitation.init(), EmailIdentity.init(), User.init(), EmailDeliveryJob.init(), AuditEvent.init(), RefreshSession.init()]);
	sender = new MemoryEmailSender();
	delivery = new EmailDeliveryService(sender, origin, secret);
	sessions = new SessionService({ secret, rateLimitSecret: secret });
	invitations = new InvitationService(secret, sessions, () => clock);
	registration = new RegistrationService({ delivery, rateLimitSecret: secret, now: () => clock });
	server = createApp({ sessionService: sessions, invitationService: invitations, registrationService: registration, allowedOrigin: origin }).listen(0, "127.0.0.1");
	await new Promise<void>((resolve) => server.once("listening", resolve));
	const address = server.address(); assert.ok(address && typeof address === "object"); base = `http://127.0.0.1:${address.port}`;
});
beforeEach(async () => {
	clock = new Date(); await clean(); sender.messages.length = 0;
	await User.create({ name: "Test Admin", email: "admin@example.com", passwordHash: await hashPassword(password), role: "ADMIN", status: "active", preferredLanguage: "en", emailVerifiedAt: clock });
	const pair = await sessions.login({ email: "admin@example.com", password }, "127.0.0.1");
	csrf = await sessions.createCsrfToken(pair.accessToken); cookie = `inventory_access=${pair.accessToken}`;
	actor = await sessions.authorizeAdminMutation(pair.accessToken, csrf, "127.0.0.1");
});
after(async () => { if (server) await new Promise<void>((resolve) => server.close(() => resolve())); if (mongoose.connection.readyState === 1) { await clean(); await mongoose.disconnect(); } });
const input = { name: "Test Staff", email: "staff@example.com", locale: "fa" } as const;
function api(path: string, body?: object, auth = cookie, proof = csrf) {
	return fetch(`${base}/api/v1${path}`, { method: body === undefined ? "GET" : "POST", headers: { Origin: origin, Cookie: auth, "X-CSRF-Token": proof, "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
}
async function deliver(id: string) {
	const record = await StaffInvitation.findById(id); assert.ok(record);
	await EmailDeliveryJob.updateOne({ _id: record.jobId }, { $set: { nextAttemptAt: new Date(0) } });
	await delivery.deliver(record.jobId);
	const message = sender.messages.at(-1); assert.ok(message);
	const link = message.text.match(/https?:\/\/\S+/)?.[0]; assert.ok(link);
	const token = new URLSearchParams(new URL(link).hash.slice(1)).get("token"); assert.ok(token);
	return token;
}
const accept = (token: string) => ({ token, password, confirmPassword: password });

test("admin only, separate record, generic registration response, atomic acceptance and cookies", async () => {
	assert.equal((await api("/users", input, "", "")).status, 401);
	assert.equal((await api("/users", input, cookie, "invalid")).status, 403);
	assert.equal((await api("/users", { ...input, role: "ADMIN" })).status, 400);
	const created = await api("/users", input); assert.equal(created.status, 201);
	const id = (await created.json()).data.id;
	assert.equal(await User.countDocuments({ email: input.email }), 0);
	const token = await deliver(id);
	const raw = await StaffInvitation.findById(id).select("+tokenHash").lean(); assert.equal(raw?.tokenHash, hashToken(token)); assert.notEqual(raw?.tokenHash, token);
	const list = await (await api("/users/invitations")).json(); assert.equal(list.data.items[0].deliveryStatus, "sent"); assert.ok(!JSON.stringify(list).includes(token)); assert.ok(!JSON.stringify(list).includes("tokenHash"));
	const register = await api("/auth/register/email", { ...input, password, confirmPassword: password }, "", ""); assert.equal(register.status, 202); assert.equal(await User.countDocuments({ email: input.email }), 0);
	assert.deepEqual((await (await api("/auth/invitations/preview", { token }, "", "")).json()).data, input);
	const [one, two] = await Promise.all([api("/auth/invitations/accept", accept(token), "", ""), api("/auth/invitations/accept", accept(token), "", "")]);
	assert.deepEqual([one.status, two.status].sort(), [200, 400]);
	const success = one.ok ? one : two;
	const user = (await success.json()).data.user; assert.equal(user.role, "STAFF"); assert.equal(user.status, "active");
	const accessCookie = success.headers.getSetCookie().find((value) => value.startsWith("inventory_access=")); assert.ok(accessCookie?.includes("HttpOnly"));
	const staffCookie = accessCookie?.split(";")[0]; assert.ok(staffCookie);
	assert.equal((await api("/auth/me", undefined, staffCookie, "")).status, 200);
	assert.equal((await api("/users/invitations", undefined, staffCookie, "")).status, 403);
	assert.equal(await User.countDocuments({ email: input.email, status: "active", emailVerifiedAt: { $exists: true } }), 1);
	assert.equal(await AuditEvent.countDocuments({ type: "STAFF_INVITATION_ACCEPTED" }), 1);
	assert.equal(await RefreshSession.countDocuments({ userId: user.id }), 1);
	assert.equal((await api("/users", input)).status, 409);
});

test("replace/revoke/expiry, rolling limit and same-link email retry", async () => {
	const first = await invitations.create(actor, input); const firstToken = await deliver(first.id);
	clock = new Date(clock.getTime() + 1_000);
	const second = await invitations.change(actor, first.id, "replace");
	await assert.rejects(invitations.preview(firstToken), { code: "INVITATION_UNAVAILABLE" });
	const secondToken = await deliver(second.id); assert.notEqual(firstToken, secondToken);
	const record = await StaffInvitation.findById(second.id); assert.ok(record);
	await EmailDeliveryJob.updateOne({ _id: record.jobId }, { $set: { status: "failed" } });
	await invitations.change(actor, second.id, "retry");
	// Test clock is advanced slightly; make the queued job due for the real worker clock.
	await EmailDeliveryJob.updateOne({ _id: record.jobId }, { $set: { nextAttemptAt: new Date(0) } });
	assert.equal(await deliver(second.id), secondToken);
	await invitations.change(actor, second.id, "revoke"); await assert.rejects(invitations.preview(secondToken), { code: "INVITATION_UNAVAILABLE" });
	const third = await invitations.create(actor, input);
	await assert.rejects(invitations.create(actor, input), { code: "RATE_LIMITED" });
	await EmailDeliveryJob.updateOne({ _id: (await StaffInvitation.findById(third.id))?.jobId }, { $set: { nextAttemptAt: new Date(0) } });
	const thirdToken = await deliver(third.id);
	clock = new Date(clock.getTime() + 72 * 3_600_000);
	await assert.rejects(invitations.accept(accept(thirdToken)), { code: "INVITATION_UNAVAILABLE" });
	assert.equal(await User.countDocuments({ email: input.email }), 0);
});

test("public registration and invitation issuance cannot both reserve an address", async () => {
	const settled = await Promise.allSettled([invitations.create(actor, input), registration.register({ ...input, password, confirmPassword: password }, "127.0.0.42")]);
	const users = await User.countDocuments({ email: input.email });
	const invites = await StaffInvitation.countDocuments({ email: input.email });
	assert.equal(users + invites, 1);
	assert.ok(settled.some((result) => result.status === "fulfilled"));
});
