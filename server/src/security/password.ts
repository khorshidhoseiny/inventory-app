import argon2 from "argon2";
import { randomBytes } from "node:crypto";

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

export function verifyPassword(
	hash: string,
	password: string,
): Promise<boolean> {
	return argon2.verify(hash, password);
}
