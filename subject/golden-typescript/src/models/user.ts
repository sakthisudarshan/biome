import type { Email, User, UserId } from "../types.js";

export function createUser(
	id: UserId,
	email: Email,
	displayName: string,
): User {
	return { id, email, displayName };
}

export function isValidDisplayName(name: string): boolean {
	return name.trim().length >= 2 && name.trim().length <= 64;
}

export function normalizeEmail(email: Email): Email {
	return email.trim().toLowerCase();
}
