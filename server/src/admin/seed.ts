import mongoose from "mongoose";
import { z } from "zod";

import { AuditEvent } from "../models/audit-event.js";
import { User } from "../models/user.js";
import { passwordPolicy } from "@inventory/shared";
import { hashPassword } from "../security/password.js";

export const initialAdminSchema = z
	.object({
		name: z.string().trim().min(1).max(100),
		email: z.string().trim().toLowerCase().email().max(254),
		password: z.string().min(passwordPolicy.minLength).max(passwordPolicy.maxLength),
		preferredLanguage: z.enum(["en", "fa"]).default("en"),
	})
	.strict();

export async function seedInitialAdmin(
	input: z.input<typeof initialAdminSchema>,
): Promise<"created" | "already-exists"> {
	const data = initialAdminSchema.parse(input);
	const existingAdmin = await User.findOne({ role: "ADMIN" });
	if (existingAdmin) return "already-exists";
	if ((await User.exists({})) !== null) {
		throw new Error("Cannot seed the initial Admin after other Users exist.");
	}

	const passwordHash = await hashPassword(data.password);
	try {
		return await mongoose.connection.transaction(async (session) => {
			if (await User.findOne({ role: "ADMIN" }).session(session)) return "already-exists" as const;
			if ((await User.exists({}).session(session)) !== null) {
				throw new Error("Cannot seed the initial Admin after other Users exist.");
			}
			const now = new Date();
			const [admin] = await User.create(
				[{
					name: data.name,
					email: data.email,
					passwordHash,
					preferredLanguage: data.preferredLanguage,
					role: "ADMIN",
					status: "active",
					emailVerifiedAt: now,
					approvedAt: now,
				}],
				{ session },
			);
			if (!admin) throw new Error("Initial Admin creation failed.");
			await AuditEvent.create(
				[{
					type: "INITIAL_ADMIN_PROVISIONED",
					actorUserId: admin._id,
					subjectUserId: admin._id,
					metadata: { source: "explicit-seed" },
				}],
				{ session },
			);
			return "created" as const;
		});
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === 11_000) {
			if (await User.exists({ role: "ADMIN" })) return "already-exists";
		}
		throw error;
	}
}
