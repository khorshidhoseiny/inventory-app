import { createHmac } from "node:crypto";

// Derive a stable pseudorandom bearer from a random invitation ID and a server-only
// key. Persist only its SHA-256 digest; retries reconstruct the same link.
export function invitationToken(id: string, secret: string) {
	return createHmac("sha256", secret).update(`inventory-staff-invitation:v1:${id}`).digest("base64url");
}
