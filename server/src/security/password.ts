import argon2 from "argon2";
import { randomBytes } from "node:crypto";

export const passwordPolicy = Object.freeze({ minLength: 12, maxLength: 128 });

export function hashPassword(password: string): Promise<string> {
	return argon2.hash(password, {
		type: argon2.argon2id,
		memoryCost: 65_536,
		timeCost: 3,
		parallelism: 1,
		salt: randomBytes(16),
		hashLength: 32,
	});
}
