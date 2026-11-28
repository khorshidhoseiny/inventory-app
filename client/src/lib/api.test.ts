import { afterEach, expect, it, vi } from "vitest";
import { fetchHealth } from "./api";
afterEach(() => vi.unstubAllGlobals());
it("rejects malformed success responses", async () => {
	vi.stubGlobal("fetch", async () => Response.json({ status: "unknown" }));
	await expect(fetchHealth()).rejects.toThrow("INVALID_RESPONSE");
});
