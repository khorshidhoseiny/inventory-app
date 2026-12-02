import { healthPath, healthyResponse } from "@inventory/shared";
import express, { type ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { acceptInvitationSchema, createInvitationSchema, invitationPageSchema, invitationTokenSchema, type InvitationService } from "./invitations/service.js";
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
import { changeAccount, lifecycleBodySchema, roleBodySchema } from "./users/lifecycle.js";
import { decideReview, getReviewNotification, retryReviewNotification, retryReviewSchema, reviewBodySchema } from "./users/review.js";
import { adminUserQuerySchema, getAdminUser, getAdminUserSummary, listAdminUsers, userIdSchema } from "./users/read.js";

interface AppDependencies {
	registrationService?: RegistrationService;
	invitationService?: InvitationService;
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

	// Authorize the current session and current database role for EVERY read.
	// Client-side route guards and navigation never grant permission.
	app.use("/api/v1/users", async (request, response, next) => {
		response.setHeader("Cache-Control", "no-store");
		try {
			if (!dependencies.sessionService) throw new AuthError("SERVICE_UNAVAILABLE", 503);
			const names = cookieNames(Boolean(dependencies.production));
			const accessToken = parseCookies(request.headers.cookie)[names.access];
			if (!accessToken) throw new AuthError("AUTH_REQUIRED", 401);
			const user = await dependencies.sessionService.currentUser(accessToken);
			if (user.role !== "ADMIN") throw new AuthError("FORBIDDEN", 403);
			next();
		} catch (error) {
			next(error);
		}
	});

	app.get("/api/v1/users", async (request, response, next) => {
		try {
			const query = adminUserQuerySchema.parse(request.query);
			response.status(200).json({ data: await listAdminUsers(query) });
		} catch (error) {
			next(error);
		}
	});

	app.get("/api/v1/users/summary", async (_request, response, next) => {
		try {
			response.status(200).json({ data: await getAdminUserSummary() });
		} catch (error) {
			next(error);
		}
	});

	function invitations() {
		if (!dependencies.invitationService) throw new AuthError("SERVICE_UNAVAILABLE", 503);
		return dependencies.invitationService;
	}
	app.get("/api/v1/users/invitations", async (request, response, next) => {
		try {
			const { page, limit } = invitationPageSchema.parse(request.query);
			response.json({ data: await invitations().list(page, limit) });
		} catch (error) { next(error); }
	});
	app.post("/api/v1/users", async (request, response, next) => {
		try {
			const actor = await authorizeMutation(request);
			response.status(201).json({ data: await invitations().create(actor, createInvitationSchema.parse(request.body)) });
		} catch (error) { next(error); }
	});
	for (const action of ["revoke", "replace", "retry"] as const) {
		app.post(`/api/v1/users/invitations/:id/${action}`, async (request, response, next) => {
			try {
				const actor = await authorizeMutation(request);
				if (!request.body || typeof request.body !== "object" || Array.isArray(request.body) || Object.keys(request.body).length !== 0) throw new AuthError("INVALID_REQUEST", 400);
				response.json({ data: await invitations().change(actor, userIdSchema.parse(request.params.id), action) });
			} catch (error) { next(error); }
		});
	}
	app.post("/api/v1/auth/invitations/preview", async (request, response, next) => {
		response.setHeader("Cache-Control", "no-store");
		try {
			const parsed = invitationTokenSchema.safeParse(request.body);
			if (!parsed.success) throw new AuthError("INVITATION_UNAVAILABLE", 400);
			response.json({ data: await invitations().preview(parsed.data.token) });
		} catch (error) { next(error); }
	});
	app.post("/api/v1/auth/invitations/accept", async (request, response, next) => {
		response.setHeader("Cache-Control", "no-store");
		try {
			if (!invitationTokenSchema.safeParse({ token: request.body?.token }).success) throw new AuthError("INVITATION_UNAVAILABLE", 400);
			const result = await invitations().accept(acceptInvitationSchema.parse(request.body));
			setSessionCookies(response, result, Boolean(dependencies.production));
			response.json({ data: { user: result.user } });
		} catch (error) { next(error); }
	});

	app.get("/api/v1/users/:id", async (request, response, next) => {
		try {
			const id = userIdSchema.parse(request.params.id);
			response.status(200).json({ data: { user: await getAdminUser(id) } });
		} catch (error) {
			next(error);
		}
	});

	app.get("/api/v1/users/:id/review-notification", async (request, response, next) => {
		try {
			response.json({ data: { notification: await getReviewNotification(userIdSchema.parse(request.params.id)) } });
		} catch (error) { next(error); }
	});
	for (const decision of ["approve", "reject", "reopen"] as const) {
		app.post(`/api/v1/users/:id/${decision}`, async (request, response, next) => {
			try {
				const { password, reason } = reviewBodySchema.parse(request.body);
				const actor = await authorizeMutation(request, true, password);
				response.json({ data: await decideReview(actor, userIdSchema.parse(request.params.id), decision, reason) });
			} catch (error) { next(error); }
		});
	}
	app.post("/api/v1/users/:id/review-notification/retry", async (request, response, next) => {
		try {
			const actor = await authorizeMutation(request);
			const { jobId } = retryReviewSchema.parse(request.body);
			response.json({ data: await retryReviewNotification(actor, userIdSchema.parse(request.params.id), jobId) });
		} catch (error) { next(error); }
	});

	for (const action of ["suspend", "reactivate", "revoke-sessions"] as const) {
		app.post(`/api/v1/users/:id/${action}`, async (request, response, next) => {
			try {
				const { password } = lifecycleBodySchema.parse(request.body);
				const actor = await authorizeMutation(request, true, password);
				response.json({ data: await changeAccount(actor, userIdSchema.parse(request.params.id), action) });
			} catch (error) { next(error); }
		});
	}
	app.patch("/api/v1/users/:id/role", async (request, response, next) => {
		try {
			const { role, password } = roleBodySchema.parse(request.body);
			const actor = await authorizeMutation(request, true, password);
			response.json({ data: await changeAccount(actor, userIdSchema.parse(request.params.id), role === "ADMIN" ? "promote" : "demote") });
		} catch (error) { next(error); }
	});

	async function authorizeMutation(request: express.Request, recentPassword = false, password?: string) {
		if (!dependencies.sessionService) throw new AuthError("SERVICE_UNAVAILABLE", 503);
		const token = parseCookies(request.headers.cookie)[cookieNames(Boolean(dependencies.production)).access];
		if (!token) throw new AuthError("AUTH_REQUIRED", 401);
		return dependencies.sessionService.authorizeAdminMutation(token, String(request.headers["x-csrf-token"] ?? ""), request.ip ?? "unknown", recentPassword, password);
	}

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
