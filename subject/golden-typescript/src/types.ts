export type UserId = string;
export type Email = string;

export interface User {
	readonly id: UserId;
	readonly email: Email;
	readonly displayName: string;
}

export interface AuditEntry {
	readonly ruleId: string;
	readonly severity: "error" | "warning" | "info";
	readonly message: string;
}
