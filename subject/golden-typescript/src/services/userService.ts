import {
	createUser,
	isValidDisplayName,
	normalizeEmail,
} from "../models/user.js";
import type { Email, User, UserId } from "../types.js";
import { isValidEmail } from "../utils/validation.js";

export class UserService {
	private readonly users = new Map<UserId, User>();

	register(id: UserId, email: Email, displayName: string): User | null {
		const normalizedEmail = normalizeEmail(email);
		if (!isValidEmail(normalizedEmail) || !isValidDisplayName(displayName)) {
			return null;
		}
		const user = createUser(id, normalizedEmail, displayName.trim());
		this.users.set(user.id, user);
		return user;
	}

	findById(id: UserId): User | undefined {
		return this.users.get(id);
	}

	listAll(): User[] {
		const result: User[] = [];
		for (const user of this.users.values()) {
			result.push(user);
		}
		return result;
	}

	count(): number {
		return this.users.size;
	}
}
