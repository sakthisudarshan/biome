export function sumValues(values: readonly number[]): number {
	let total = 0;
	for (const value of values) {
		total += value;
	}
	return total;
}

export function average(values: readonly number[]): number {
	if (values.length === 0) {
		return 0;
	}
	return sumValues(values) / values.length;
}

export function violationDensityPerKloc(
	violations: number,
	loc: number,
): number {
	if (loc <= 0) {
		return 0;
	}
	return violations / (loc / 1000);
}
