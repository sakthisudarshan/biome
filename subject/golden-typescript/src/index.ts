import { UserService } from "./services/userService.js";
import type { AuditEntry } from "./types.js";
import { average, violationDensityPerKloc } from "./utils/mathUtils.js";

export function buildSampleAuditTrail(): AuditEntry[] {
	return [
		{
			ruleId: "lint/correctness/noUnusedVariables",
			severity: "error",
			message: "All variables referenced",
		},
		{
			ruleId: "lint/style/useNamingConvention",
			severity: "warning",
			message: "Naming conventions satisfied",
		},
	];
}

export function demoMetrics(): { density: number; userCount: number } {
	const service = new UserService();
	service.register("u-1", "alpha@example.com", "Alpha User");
	service.register("u-2", "beta@example.com", "Beta User");
	const loc = 420;
	const violations = 0;
	return {
		density: violationDensityPerKloc(violations, loc),
		userCount: average([service.count(), 2]),
	};
}

export { UserService };
