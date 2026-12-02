import type { StaffInvitationView } from "@inventory/shared";
import type { InvitationAction } from "./api";
export function invitationActions(record: StaffInvitationView): InvitationAction[] {
	if (record.status === "expired") return ["replace"];
	if (record.status !== "pending") return [];
	return record.deliveryStatus === "failed" ? ["retry", "replace", "revoke"] : ["replace", "revoke"];
}
