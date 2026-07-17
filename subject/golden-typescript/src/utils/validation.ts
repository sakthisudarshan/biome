import type { Email } from "../types.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: Email): boolean {
	return EMAIL_PATTERN.test(value);
}

export function isNonEmptyString(value: string): boolean {
	return value.trim().length > 0;
}

export function clamp(value: number, min: number, max: number): number {
	if (value < min) {
		return min;
	}
	if (value > max) {
		return max;
	}
	return value;
}
