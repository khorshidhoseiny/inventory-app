import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import mongoose from "mongoose";

import { createApp } from "../src/app.js";
import { SessionService } from "../src/auth/session.js";
import { connectDatabase } from "../src/db/connect.js";
import { AuditEvent } from "../src/models/audit-event.js";
import { LoginAttempt } from "../src/models/login-attempt.js";
import { RefreshSession } from "../src/models/refresh-session.js";
import { User } from "../src/models/user.js";
import { hashPassword } from "../src/security/password.js";
import { hashRateLimitValue } from "../src/security/token.js";

const origin = "http://localhost:5173";
const rateLimitSecret = "session-rate-limit-secret-at-least-32-chars";
const sessionSecret = "session-signing-secret-at-least-32-characters";
const mongoUri =
	process.env.MONGODB_URI ??
	"mongodb://127.0.0.1:27017/inventory_app_test?replicaSet=rs0&directConnection=true";
let passwordHash = "";

before(async () => {
	await connectDatabase(
		mongoUri.replace("inventory_app?", "inventory_app_test?"),
	);
	passwordHash = await hashPassword("correct horse battery staple");
});

after(async () => {
	await Promise.all([
		User.deleteMany({}),
		AuditEvent.deleteMany({}),
		LoginAttempt.deleteMany({}),
		RefreshSession.deleteMany({}),
	]);
	await mongoose.disconnect();
});

beforeEach(async () => {
	await Promise.all([
		User.deleteMany({}),
		AuditEvent.deleteMany({}),
		LoginAttempt.deleteMany({}),
		RefreshSession.deleteMany({}),
	]);
});

class CookieJar {
	readonly values = new Map<string, string>();

	capture(response: Response) {
		for (const cookie of response.headers.getSetCookie()) {
			const [pair] = cookie.split(";", 1);
			const separator = pair?.indexOf("=") ?? -1;
			if (!pair || separator < 1) continue;
			const name = pair.slice(0, separator);
			const value = pair.slice(separator + 1);
			if (value) this.values.set(name, value);
			else this.values.delete(name);
		}
	}

	header() {
		return [...this.values]
			.map(([name, value]) => `${name}=${value}`)
			.join("; ");
	}
}

async function listen(
	options: { production?: boolean; now?: () => Date } = {},
) {
	const sessionService = new SessionService({
		secret: sessionSecret,
		rateLimitSecret,
		now: options.now,
	});
	const app = createApp({
		sessionService,
		allowedOrigin: origin,
		production: options.production,
	});
	const server = app.listen(0, "127.0.0.1");
	await new Promise<void>((resolve) => server.once("listening", resolve));
	const address = server.address();
	assert.ok(address && typeof address === "object");
	return {
		url: `http://127.0.0.1:${address.port}`,
		close: () => new Promise<void>((resolve) => server.close(() => resolve())),
	};
}

async function createUser(
	email: string,
	status: "pending" | "active" | "rejected" | "suspended" = "active",
) {
	return User.create({
		name: "Session User",
		email,
		passwordHash,
		role: "STAFF",
		status,
		preferredLanguage: "en",
		emailVerifiedAt: new Date(),
	});
}

async function request(
	baseUrl: string,
	path: string,
	options: {
		jar?: CookieJar;
		method?: "GET" | "POST";
		body?: unknown;
		csrf?: string;
		origin?: string | null;
		cookie?: string;
	} = {},
) {
	const headers = new Headers();
	if (options.origin !== null) headers.set("Origin", options.origin ?? origin);
	const cookie = options.cookie ?? options.jar?.header();
	if (cookie) headers.set("Cookie", cookie);
	if (options.csrf) headers.set("X-CSRF-Token", options.csrf);
	if (options.body !== undefined)
		headers.set("Content-Type", "application/json");
	const response = await fetch(`${baseUrl}${path}`, {
		method: options.method ?? "GET",
		headers,
		body: options.body === undefined ? undefined : JSON.stringify(options.body),
	});
	options.jar?.capture(response);
	return response;
}

async function login(
	baseUrl: string,
	jar: CookieJar,
	email = "active@example.com",
) {
	return request(baseUrl, "/api/v1/auth/login/email", {
		jar,
		method: "POST",
		body: { email, password: "correct horse battery staple" },
	});
}

async function csrf(baseUrl: string, jar: CookieJar) {
	const response = await request(baseUrl, "/api/v1/auth/csrf", { jar });
	assert.equal(response.status, 200);
	return (await response.json()).data.csrfToken as string;
}

test("active login issues local cookies, restores the User, rotates, and revokes replay", async () => {
	const user = await createUser("active@example.com");
	const server = await listen();
	const jar = new CookieJar();
	try {
		const response = await login(server.url, jar);
		assert.equal(response.status, 200);
		assert.deepEqual(await response.json(), {
			data: {
				user: {
					id: user._id.toString(),
					name: "Session User",
					email: "active@example.com",
					role: "STAFF",
					status: "active",
					preferredLanguage: "en",
				},
			},
		});
		const cookies = response.headers.getSetCookie();
		assert.equal(cookies.length, 2);
		assert.match(
			cookies[0] ?? "",
			/^inventory_access=.*Max-Age=900.*Path=\/api\/v1.*HttpOnly.*SameSite=Lax/,
		);
		assert.match(
			cookies[1] ?? "",
			/^inventory_refresh=.*Max-Age=604800.*Path=\/api\/v1\/auth.*HttpOnly.*SameSite=Strict/,
		);
		assert.doesNotMatch(cookies.join("\n"), /Secure/);
		assert.equal(
			(await request(server.url, "/api/v1/auth/me", { jar })).status,
			200,
		);

		const oldCookies = jar.header();
		const token = await csrf(server.url, jar);
		const refreshed = await request(server.url, "/api/v1/auth/refresh", {
			jar,
			method: "POST",
			body: {},
			csrf: token,
		});
		assert.equal(refreshed.status, 200);
		assert.notEqual(jar.header(), oldCookies);

		const replay = await request(server.url, "/api/v1/auth/refresh", {
			method: "POST",
			body: {},
			cookie: oldCookies,
			csrf: token,
		});
		assert.equal(replay.status, 401);
		assert.equal((await replay.json()).error.code, "AUTH_SESSION_REVOKED");
		assert.equal(
			(await request(server.url, "/api/v1/auth/me", { jar })).status,
			401,
		);
		assert.equal(await AuditEvent.countDocuments({ type: "USER_LOGIN" }), 1);
		assert.equal(
			await AuditEvent.countDocuments({ type: "REFRESH_REPLAY_DETECTED" }),
			1,
		);
	} finally {
		await server.close();
	}
});

test("production uses Secure prefixed cookies with the confirmed paths", async () => {
	await createUser("active@example.com");
	const server = await listen({ production: true });
	try {
		const response = await login(server.url, new CookieJar());
		assert.equal(response.status, 200);
		const cookies = response.headers.getSetCookie();
		assert.match(
			cookies[0] ?? "",
			/^__Secure-inventory_access=.*Path=\/api\/v1.*HttpOnly.*Secure/,
		);
		assert.match(
			cookies[1] ?? "",
			/^__Secure-inventory_refresh=.*Path=\/api\/v1\/auth.*HttpOnly.*Secure/,
		);
	} finally {
		await server.close();
	}
});

test("invalid credentials are generic, limits both keys, and non-active states receive no cookies", async () => {
	await createUser("active@example.com");
	for (const status of ["pending", "rejected", "suspended"] as const) {
		await createUser(`${status}@example.com`, status);
	}
	const server = await listen();
	try {
		for (const [email, password] of [
			["unknown@example.com", "wrong password"],
			["active@example.com", "wrong password"],
		]) {
			const response = await request(server.url, "/api/v1/auth/login/email", {
				method: "POST",
				body: { email, password },
			});
			assert.equal(response.status, 401);
			assert.equal((await response.json()).error.code, "INVALID_CREDENTIALS");
		}
		for (const status of ["pending", "rejected", "suspended"] as const) {
			const response = await login(
				server.url,
				new CookieJar(),
				`${status}@example.com`,
			);
			assert.equal(response.status, 403);
			assert.equal(
				(await response.json()).error.code,
				`ACCOUNT_${status.toUpperCase()}`,
			);
			assert.equal(response.headers.getSetCookie().length, 0);
		}

		const emailKey = hashRateLimitValue("limited@example.com", rateLimitSecret);
		const ipKey = hashRateLimitValue("rate-limited-ip", rateLimitSecret);
		await LoginAttempt.insertMany(
			Array.from({ length: 10 }, () => ({
				emailKey,
				ipKey,
				createdAt: new Date(),
			})),
		);
		const limited = await request(server.url, "/api/v1/auth/login/email", {
			method: "POST",
			body: { email: "limited@example.com", password: "wrong password" },
		});
		assert.equal(limited.status, 429);

		const sharedIpKey = hashRateLimitValue("127.0.0.1", rateLimitSecret);
		await LoginAttempt.insertMany(
			Array.from({ length: 10 }, (_, index) => ({
				emailKey: hashRateLimitValue(`other-${index}@example.com`, rateLimitSecret),
				ipKey: sharedIpKey,
				createdAt: new Date(),
			})),
		);
		const ipLimited = await request(server.url, "/api/v1/auth/login/email", {
			method: "POST",
			body: { email: "another@example.com", password: "wrong password" },
		});
		assert.equal(ipLimited.status, 429);
	} finally {
		await server.close();
	}
});

test("origin and CSRF are enforced, logout revokes only its device session", async () => {
	await createUser("active@example.com");
	const server = await listen();
	const first = new CookieJar();
	const second = new CookieJar();
	try {
		const foreign = await request(server.url, "/api/v1/auth/login/email", {
			method: "POST",
			origin: "https://attacker.example",
			body: {
				email: "active@example.com",
				password: "correct horse battery staple",
			},
		});
		assert.equal(foreign.status, 403);
		assert.equal((await foreign.json()).error.code, "ORIGIN_INVALID");
		assert.equal((await login(server.url, first)).status, 200);
		assert.equal((await login(server.url, second)).status, 200);
		const missingCsrf = await request(server.url, "/api/v1/auth/logout", {
			jar: new CookieJar(),
			cookie: first.header(),
			method: "POST",
			body: {},
		});
		assert.equal(missingCsrf.status, 403);
		const firstToken = await csrf(server.url, first);
		const signedOut = await request(server.url, "/api/v1/auth/logout", {
			jar: first,
			method: "POST",
			body: {},
			csrf: firstToken,
		});
		assert.equal(signedOut.status, 200);
		assert.equal(
			(await request(server.url, "/api/v1/auth/me", { jar: first })).status,
			401,
		);
		assert.equal(
			(await request(server.url, "/api/v1/auth/me", { jar: second })).status,
			200,
		);
		assert.equal(await AuditEvent.countDocuments({ type: "USER_LOGOUT" }), 1);
		await User.updateOne(
			{ email: "active@example.com" },
			{ $set: { status: "suspended" } },
		);
		assert.equal(
			(await request(server.url, "/api/v1/auth/me", { jar: second })).status,
			401,
		);
	} finally {
		await server.close();
	}
});

test("an expired access token restores through the current refresh family", async () => {
	await createUser("active@example.com");
	let now = new Date("2030-01-01T00:00:00.000Z");
	const server = await listen({ now: () => now });
	const jar = new CookieJar();
	try {
		assert.equal((await login(server.url, jar)).status, 200);
		now = new Date(now.getTime() + 16 * 60 * 1_000);
		assert.equal(
			(await request(server.url, "/api/v1/auth/me", { jar })).status,
			401,
		);
		const token = await csrf(server.url, jar);
		assert.equal(
			(
				await request(server.url, "/api/v1/auth/refresh", {
					jar,
					method: "POST",
					body: {},
					csrf: token,
				})
			).status,
			200,
		);
		assert.equal(
			(await request(server.url, "/api/v1/auth/me", { jar })).status,
			200,
		);
	} finally {
		await server.close();
	}
});
