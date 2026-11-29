import { createHash, randomBytes } from "node:crypto";

export function createRandomToken(): string {
	return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

export function hashRateLimitValue(value: string, secret: string): string {
	return createHash("sha256").update(`${secret}:${value}`).digest("hex");
}
