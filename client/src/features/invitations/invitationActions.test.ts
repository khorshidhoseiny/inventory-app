import { expect, test } from "vitest";
import type { StaffInvitationView } from "@inventory/shared";
import { invitationActions } from "./invitationActions";
const base: StaffInvitationView = { id: "test", name: "Staff", email: "staff@example.com", locale: "en", status: "pending", deliveryStatus: "sent", createdAt: "2026-12-01T00:00:00.000Z", expiresAt: "2026-12-04T00:00:00.000Z" };
test("lifecycle and mail delivery have independent actions", () => {
	expect(invitationActions(base)).toEqual(["replace", "revoke"]);
	expect(invitationActions({ ...base, deliveryStatus: "failed" })).toEqual(["retry", "replace", "revoke"]);
	expect(invitationActions({ ...base, status: "expired", deliveryStatus: "failed" })).toEqual(["replace"]);
	expect(invitationActions({ ...base, status: "accepted" })).toEqual([]);
	expect(invitationActions({ ...base, status: "revoked" })).toEqual([]);
});
