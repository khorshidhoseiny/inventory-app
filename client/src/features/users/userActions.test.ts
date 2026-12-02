import { expect, test } from "vitest";
import type { AdminUser } from "@inventory/shared";
import { availableUserActions } from "./userActions";

const user: AdminUser = { id: "target", name: "Test", email: "target@example.com", role: "STAFF", status: "active", preferredLanguage: "en", emailVerifiedAt: "2026-01-01", createdAt: "2026-01-01", lastLoginAt: null };

test("management eligibility distinguishes account state, role and own account", () => {
	expect(availableUserActions(user, "target")).toEqual([]);
	expect(availableUserActions(user, "actor")).toEqual(["promote", "suspend", "revoke-sessions"]);
	expect(availableUserActions({ ...user, emailVerifiedAt: null }, "actor")).not.toContain("promote");
	expect(availableUserActions({ ...user, status: "suspended" }, "actor")).toEqual(["reactivate", "revoke-sessions"]);
	expect(availableUserActions({ ...user, role: "ADMIN" }, "actor")).toEqual(["demote", "suspend", "revoke-sessions"]);
	expect(availableUserActions({ ...user, status: "pending" }, "actor")).toEqual(["approve", "reject"]);
	expect(availableUserActions({ ...user, status: "rejected" }, "actor")).toEqual(["reopen"]);
});
