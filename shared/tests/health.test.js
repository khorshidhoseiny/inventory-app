import assert from "node:assert/strict";
import test from "node:test";
import { healthyResponse, isHealthyResponse } from "@inventory/shared";
test("recognizes the health response", () => {
	assert.equal(isHealthyResponse(healthyResponse), true);
	for (const invalid of [null, {}, "ok", { status: "offline" }]) {
		assert.equal(isHealthyResponse(invalid), false);
	}
});
