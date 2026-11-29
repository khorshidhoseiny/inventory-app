import { healthPath, healthyResponse } from "@inventory/shared";
import express, { type ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";

import {
	emailRegistrationSchema,
	RegistrationError,
	resendVerificationSchema,
	type RegistrationService,
	verifyEmailSchema,
} from "./auth/registration.js";
import type { MemoryEmailSender } from "./email/sender.js";

interface AppDependencies {
	registrationService?: RegistrationService;
	memoryEmailSender?: MemoryEmailSender;
	exposeTestEmail?: boolean;
}

export function createApp(dependencies: AppDependencies = {}) {
	const app = express();
	app.disable("x-powered-by");
	app.set("trust proxy", false);
	app.use(express.json({ limit: "1mb" }));

	app.get(healthPath, (_request, response) => {
		const ready = mongoose.connection.readyState === 1;
		response
			.status(ready ? 200 : 503)
			.json(ready ? healthyResponse : { error: { code: "SERVICE_UNAVAILABLE" } });
	});

	app.post("/api/v1/auth/register/email", async (request, response, next) => {
		try {
			if (!dependencies.registrationService)
				throw new RegistrationError("SERVICE_UNAVAILABLE", 503);
			const input = emailRegistrationSchema.parse(request.body);
			await dependencies.registrationService.register(input, request.ip ?? "unknown");
			response.status(202).json({ data: { status: "check_email" } });
		} catch (error) {
			next(error);
		}
	});

	app.post("/api/v1/auth/email/resend", async (request, response, next) => {
		try {
			if (!dependencies.registrationService)
				throw new RegistrationError("SERVICE_UNAVAILABLE", 503);
			const input = resendVerificationSchema.parse(request.body);
			await dependencies.registrationService.resend(input.email, request.ip ?? "unknown");
			response.status(202).json({ data: { status: "accepted" } });
		} catch (error) {
			next(error);
		}
	});

	app.post("/api/v1/auth/email/verify", async (request, response, next) => {
		try {
			if (!dependencies.registrationService)
				throw new RegistrationError("SERVICE_UNAVAILABLE", 503);
			const input = verifyEmailSchema.parse(request.body);
			await dependencies.registrationService.verify(input.token);
			response.status(200).json({ data: { status: "awaiting_admin" } });
		} catch (error) {
			next(error);
		}
	});

	if (dependencies.exposeTestEmail && dependencies.memoryEmailSender) {
		const memoryEmailSender = dependencies.memoryEmailSender;
		app.get("/api/v1/testing/emails/latest", (request, response) => {
			const recipient = String(request.query.recipient ?? "").toLowerCase();
			const message = [...memoryEmailSender.messages]
				.reverse()
				.find((candidate) => candidate.to.toLowerCase() === recipient);
			response.status(message ? 200 : 404).json(
				message
					? { data: { subject: message.subject, text: message.text } }
					: { error: { code: "NOT_FOUND" } },
			);
		});
	}

	app.use((_request, response) => {
		response.status(404).json({ error: { code: "NOT_FOUND" } });
	});

	const handleError: ErrorRequestHandler = (error, _request, response, next) => {
		if (response.headersSent) return next(error);
		if (error instanceof ZodError) {
			const fields = Object.fromEntries(
				error.issues.map((issue) => [issue.path.join(".") || "form", issue.message]),
			);
			response.status(400).json({ error: { code: "VALIDATION_ERROR", fields } });
			return;
		}
		if (error instanceof RegistrationError) {
			response.status(error.status).json({ error: { code: error.code } });
			return;
		}
		if (
			typeof error === "object" &&
			error !== null &&
			"status" in error &&
			error.status === 400
		) {
			response.status(400).json({ error: { code: "INVALID_REQUEST" } });
			return;
		}
		console.error("Unhandled API error", {
			name: error instanceof Error ? error.name : "UnknownError",
		});
		response.status(500).json({ error: { code: "INTERNAL_ERROR" } });
	};
	app.use(handleError);
	return app;
}

export const app = createApp();
