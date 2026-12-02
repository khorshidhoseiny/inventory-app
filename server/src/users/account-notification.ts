import type { AccountNotificationKind } from "@inventory/shared";
import type { ClientSession, Types } from "mongoose";
import { EmailDeliveryJob } from "../models/email-delivery-job.js";
import { User } from "../models/user.js";

export const notificationKinds = {
	REVIEW_APPROVED: "approved", REVIEW_REJECTED: "rejected",
	ACCOUNT_PROMOTED: "promoted", ACCOUNT_DEMOTED: "demoted",
	ACCOUNT_SUSPENDED: "suspended", ACCOUNT_REACTIVATED: "reactivated",
} as const satisfies Record<string, AccountNotificationKind>;
export type NotificationJobKind = keyof typeof notificationKinds;
export const accountNotificationJobs = Object.keys(notificationKinds);
export function notificationKind(kind: string): AccountNotificationKind | undefined {
	return Object.hasOwn(notificationKinds, kind) ? notificationKinds[kind as NotificationJobKind] : undefined;
}

/** Latest outcome wins. Keep historical sent jobs, cancel obsolete unsent ones. */
export async function replaceAccountNotification(user: { _id: Types.ObjectId; email: string; preferredLanguage: "en" | "fa" }, kind: NotificationJobKind | null, now: Date, session: ClientSession) {
	await EmailDeliveryJob.updateMany({ userId: user._id, kind: { $in: accountNotificationJobs }, status: { $in: ["pending", "processing", "failed"] } }, { $set: { status: "cancelled" } }, { session });
	if (!kind) {
		await User.updateOne({ _id: user._id }, { $unset: { reviewDeliveryJobId: 1 } }, { session });
		return;
	}
	const [job] = await EmailDeliveryJob.create([{ kind, userId: user._id, recipient: user.email, locale: user.preferredLanguage, status: "pending", attempts: 0, nextAttemptAt: now }], { session });
	if (!job) throw new Error("Notification creation failed");
	await User.updateOne({ _id: user._id }, { $set: { reviewDeliveryJobId: job._id } }, { session });
}
