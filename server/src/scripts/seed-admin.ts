import mongoose from "mongoose";

import { seedInitialAdmin } from "../admin/seed.js";
import { connectDatabase } from "../db/connect.js";

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI } = process.env;

try {
	if (!MONGODB_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
		throw new Error("MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD are required.");
	}
	await connectDatabase(MONGODB_URI);
	const result = await seedInitialAdmin({
		name: ADMIN_NAME,
		email: ADMIN_EMAIL,
		password: ADMIN_PASSWORD,
		preferredLanguage: process.env.ADMIN_LANGUAGE === "fa" ? "fa" : "en",
	});
	console.info(result === "created" ? "Initial Admin created." : "Admin already exists; no changes made.");
} catch (error) {
	console.error(error instanceof Error ? error.message : "Initial Admin seed failed.");
	process.exitCode = 1;
} finally {
	await mongoose.disconnect();
}
