import mongoose from "mongoose";

import { InvitationService } from "./invitations/service.js";
import { StaffInvitation } from "./models/staff-invitation.js";
import { EmailIdentity } from "./invitations/identity.js";
import { createApp } from "./app.js";
import { RegistrationService } from "./auth/registration.js";
import { SessionService } from "./auth/session.js";
import { readConfig } from "./config/env.js";
import { connectDatabase } from "./db/connect.js";
import { EmailDeliveryService } from "./email/delivery.js";
import { MemoryEmailSender, SmtpEmailSender } from "./email/sender.js";

try {
	const config = readConfig(process.env);
	await connectDatabase(config.MONGODB_URI);
	// Ensure new collections and unique indexes exist before transactions use them.
	await Promise.all([StaffInvitation.init(), EmailIdentity.init()]);
	const memoryEmailSender =
		config.EMAIL_TRANSPORT === "memory" ? new MemoryEmailSender() : undefined;
	const sender =
		memoryEmailSender ??
		new SmtpEmailSender({
			host: config.SMTP_HOST as string,
			port: config.SMTP_PORT,
			secure: config.SMTP_SECURE,
			user: config.SMTP_USER as string,
			password: config.SMTP_PASSWORD as string,
			from: config.MAIL_FROM as string,
		});
	const delivery = new EmailDeliveryService(sender, config.APP_BASE_URL, config.SESSION_SECRET);
	const registrationService = new RegistrationService({
		delivery,
		rateLimitSecret: config.RATE_LIMIT_SECRET,
	});
	const sessionService = new SessionService({
		secret: config.SESSION_SECRET,
		rateLimitSecret: config.RATE_LIMIT_SECRET,
	});
	const app = createApp({
		registrationService,
		invitationService: new InvitationService(config.SESSION_SECRET, sessionService),
		sessionService,
		allowedOrigin: new URL(config.APP_BASE_URL).origin,
		production: config.NODE_ENV === "production",
		memoryEmailSender,
		exposeTestEmail: config.NODE_ENV === "test" && Boolean(memoryEmailSender),
	});
	const server = app.listen(config.PORT, (error?: Error) => {
		if (error) {
			console.error("API listener failed.");
			process.exitCode = 1;
			void mongoose.disconnect();
			return;
		}
		console.log("API listening on port", config.PORT);
	});
	const worker = setInterval(() => { void delivery.deliverDue().catch(() => console.error("Email delivery worker failed.")); }, 30_000);
	worker.unref();
	const shutdown = () => {
		clearInterval(worker);
		server.close(() => void mongoose.disconnect());
	};
	process.once("SIGTERM", shutdown);
	process.once("SIGINT", shutdown);
} catch {
	console.error(
		"API startup failed. Check configuration and MongoDB availability.",
	);
	process.exitCode = 1;
	await mongoose.disconnect();
}
