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
import {
	accessLifetimeSeconds,
	AuthError,
	loginSchema,
	refreshLifetimeSeconds,
	type SessionService,
} from "./auth/session.js";
import type { MemoryEmailSender } from "./email/sender.js";

interface AppDependencies {
	registrationService?: RegistrationService;
	sessionService?: SessionService;
	allowedOrigin?: string;
	production?: boolean;
	memoryEmailSender?: MemoryEmailSender;
	exposeTestEmail?: boolean;
}

export function createApp(dependencies: AppDependencies = {}) {
	const app = express();
	app.disable("x-powered-by");
	app.set("trust proxy", false);
	app.use(express.json({ limit: "1mb" }));
	app.use((request, _response, next) => {
		if (
			dependencies.allowedOrigin &&
			!["GET", "HEAD", "OPTIONS"].includes(request.method) &&
			request.headers.origin !== dependencies.allowedOrigin
		) {
			return next(new AuthError("ORIGIN_INVALID", 403));
		}
		next();
	});

	app.get(healthPath, (_request, response) => {
		const ready = mongoose.connection.readyState === 1;
		response
			.status(ready ? 200 : 503)
			.json(
				ready ? healthyResponse : { error: { code: "SERVICE_UNAVAILABLE" } },
			);
	});

	app.post("/api/v1/auth/register/email", async (request, response, next) => {
		try {
			if (!dependencies.registrationService)
				throw new RegistrationError("SERVICE_UNAVAILABLE", 503);
			const input = emailRegistrationSchema.parse(request.body);
			await dependencies.registrationService.register(
				input,
				request.ip ?? "unknown",
			);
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
			await dependencies.registrationService.resend(
				input.email,
				request.ip ?? "unknown",
			);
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

	app.post("/api/v1/auth/login/email", async (request, response, next) => {
		try {
			if (!dependencies.sessionService)
				throw new AuthError("SERVICE_UNAVAILABLE", 503);
			const result = await dependencies.sessionService.login(
				loginSchema.parse(request.body),
				request.ip ?? "unknown",
			);
			setSessionCookies(response, result, Boolean(dependencies.production));
			response.status(200).json({ data: { user: result.user } });
		} catch (error) {
			next(error);
		}
	});

	app.get("/api/v1/auth/csrf", async (request, response, next) => {
		try {
			if (!dependencies.sessionService)
				throw new AuthError("SERVICE_UNAVAILABLE", 503);
			const cookies = parseCookies(request.headers.cookie);
			const names = cookieNames(Boolean(dependencies.production));
			const token = await dependencies.sessionService.createCsrfToken(
				cookies[names.access],
				cookies[names.refresh],
			);
			response.setHeader("Cache-Control", "no-store");
			response.status(200).json({ data: { csrfToken: token } });
		} catch (error) {
			next(error);
		}
	});

	app.post("/api/v1/auth/refresh", async (request, response, next) => {
		try {
			if (!dependencies.sessionService)
				throw new AuthError("SERVICE_UNAVAILABLE", 503);
			const names = cookieNames(Boolean(dependencies.production));
			const refreshToken = parseCookies(request.headers.cookie)[names.refresh];
			if (!refreshToken) throw new AuthError("AUTH_REQUIRED", 401);
			const result = await dependencies.sessionService.refresh(
				refreshToken,
				String(request.headers["x-csrf-token"] ?? ""),
			);
			setSessionCookies(response, result, Boolean(dependencies.production));
			response.status(200).json({ data: { user: result.user } });
		} catch (error) {
			clearSessionCookies(response, Boolean(dependencies.production));
			next(error);
		}
	});

	app.get("/api/v1/auth/me", async (request, response, next) => {
		try {
			if (!dependencies.sessionService)
				throw new AuthError("SERVICE_UNAVAILABLE", 503);
			const names = cookieNames(Boolean(dependencies.production));
			const accessToken = parseCookies(request.headers.cookie)[names.access];
			if (!accessToken) throw new AuthError("AUTH_REQUIRED", 401);
			const user = await dependencies.sessionService.currentUser(accessToken);
			response.setHeader("Cache-Control", "no-store");
			response.status(200).json({ data: { user } });
		} catch (error) {
			next(error);
		}
	});

	app.post("/api/v1/auth/logout", async (request, response, next) => {
		try {
			if (!dependencies.sessionService)
				throw new AuthError("SERVICE_UNAVAILABLE", 503);
			const names = cookieNames(Boolean(dependencies.production));
			const refreshToken = parseCookies(request.headers.cookie)[names.refresh];
			if (refreshToken) {
				await dependencies.sessionService.logout(
					refreshToken,
					String(request.headers["x-csrf-token"] ?? ""),
				);
			}
			clearSessionCookies(response, Boolean(dependencies.production));
			response.status(200).json({ data: { status: "signed_out" } });
		} catch (error) {
			clearSessionCookies(response, Boolean(dependencies.production));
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
			response
				.status(message ? 200 : 404)
				.json(
					message
						? { data: { subject: message.subject, text: message.text } }
						: { error: { code: "NOT_FOUND" } },
				);
		});
	}

	app.use((_request, response) => {
		response.status(404).json({ error: { code: "NOT_FOUND" } });
	});

	const handleError: ErrorRequestHandler = (
		error,
		_request,
		response,
		next,
	) => {
		if (response.headersSent) return next(error);
		if (error instanceof ZodError) {
			const fields = Object.fromEntries(
				error.issues.map((issue) => [
					issue.path.join(".") || "form",
					issue.message,
				]),
			);
			response
				.status(400)
				.json({ error: { code: "VALIDATION_ERROR", fields } });
			return;
		}
		if (error instanceof RegistrationError) {
			response.status(error.status).json({ error: { code: error.code } });
			return;
		}
		if (error instanceof AuthError) {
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

function parseCookies(header?: string): Record<string, string> {
	if (!header) return {};
	return Object.fromEntries(
		header.split(";").flatMap((part) => {
			const separator = part.indexOf("=");
			if (separator < 1) return [];
			return [
				[
					part.slice(0, separator).trim(),
					decodeURIComponent(part.slice(separator + 1)),
				],
			];
		}),
	);
}

function cookieNames(production: boolean) {
	return production
		? {
				access: "__Secure-inventory_access",
				refresh: "__Secure-inventory_refresh",
			}
		: { access: "inventory_access", refresh: "inventory_refresh" };
}

function setSessionCookies(
	response: express.Response,
	tokens: { accessToken: string; refreshToken: string },
	production: boolean,
) {
	const names = cookieNames(production);
	response.cookie(names.access, tokens.accessToken, {
		httpOnly: true,
		secure: production,
		sameSite: "lax",
		path: "/api/v1",
		maxAge: accessLifetimeSeconds * 1_000,
	});
	response.cookie(names.refresh, tokens.refreshToken, {
		httpOnly: true,
		secure: production,
		sameSite: "strict",
		path: "/api/v1/auth",
		maxAge: refreshLifetimeSeconds * 1_000,
	});
}

function clearSessionCookies(response: express.Response, production: boolean) {
	const names = cookieNames(production);
	response.clearCookie(names.access, {
		httpOnly: true,
		secure: production,
		sameSite: "lax",
		path: "/api/v1",
	});
	response.clearCookie(names.refresh, {
		httpOnly: true,
		secure: production,
		sameSite: "strict",
		path: "/api/v1/auth",
	});
}
