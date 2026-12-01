import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import mongoose from "mongoose";
import { app } from "../src/app.js";
import { readConfig } from "../src/config/env.js";
import { connectDatabase } from "../src/db/connect.js";

test("invalid configuration gives a safe error", () => {
	assert.throws(
		() => readConfig({ PORT: "0", MONGODB_URI: "invalid", RATE_LIMIT_SECRET: "a".repeat(32) }),
		/^Error: Invalid server configuration\.$/,
	);
});

test("production requires SMTP while local blank SMTP values are accepted", () => {
	const common = {
		MONGODB_URI: "mongodb://127.0.0.1:27017/inventory_app_test",
		RATE_LIMIT_SECRET: "a".repeat(32),
		SESSION_SECRET: "b".repeat(32),
		SMTP_HOST: "",
		SMTP_USER: "",
		SMTP_PASSWORD: "",
		MAIL_FROM: "",
	};
	assert.equal(readConfig({ ...common, NODE_ENV: "test" }).EMAIL_TRANSPORT, "memory");
	assert.throws(
		() => readConfig({ ...common, NODE_ENV: "production", EMAIL_TRANSPORT: "memory" }),
		/^Error: Invalid server configuration\.$/,
	);
});

test("unreachable database rejects the connection", async () => {
	await assert.rejects(
		connectDatabase("mongodb://127.0.0.1:1/inventory_app_test"),
	);
});

test("health reflects a real replica-set connection", async (context) => {
	const server = app.listen(0, "127.0.0.1");
	context.after(async () => {
		await new Promise<void>((resolve) => server.close(() => resolve()));
		await mongoose.disconnect();
	});
	await once(server, "listening");
	const address = server.address();
	assert.ok(address && typeof address === "object");
	const url = `http://127.0.0.1:${address.port}/api/v1/health`;
	const unavailable = await fetch(url);
	assert.equal(unavailable.status, 503);
	assert.deepEqual(await unavailable.json(), {
		error: { code: "SERVICE_UNAVAILABLE" },
	});
	const missing = await fetch(new URL("/api/v1/missing", url));
	assert.equal(missing.status, 404);
	assert.deepEqual(await missing.json(), { error: { code: "NOT_FOUND" } });
	const invalid = await fetch(url, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: "{private",
	});
	assert.equal(invalid.status, 400);
	assert.deepEqual(await invalid.json(), {
		error: { code: "INVALID_REQUEST" },
	});
	await connectDatabase(
		"mongodb://127.0.0.1:27017/inventory_app_test?replicaSet=rs0&directConnection=true",
	);
	assert.ok(mongoose.connection.db);
	const hello = await mongoose.connection.db.admin().command({ hello: 1 });
	assert.equal(hello.setName, "rs0");
	assert.equal(hello.isWritablePrimary, true);
	const response = await fetch(url);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), { status: "ok" });
});
