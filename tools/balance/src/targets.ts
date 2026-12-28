export interface Target {
	/** What is measured, including the unit. */
	readonly name: string;
	/** What the design's model predicts. */
	readonly model: number;
	/** The lowest and highest allowed values. */
	readonly min: number;
	readonly max: number;
}

/**
 * Every pacing target. Changing one is a major balance change, so it needs Sylvie's approval.
 *
 * The first three describe the placeholder content. The first playable replaces them.
 */
export const TARGETS = {
	firstHourUpgrades: within(15, { name: 'Upgrades bought in the first hour', model: 55 }),
	firstHourLongestWait: {
		name: 'Longest wait between purchases in the first hour, in minutes',
		model: 6.5,
		min: 0,
		max: 8,
	},
	firstWeekLongestWait: {
		name: 'Longest wait between purchases in the first week, in hours',
		model: 21,
		min: 0,
		max: 24,
	},
	laterRunMinutes: {
		name: 'Length of a later run, in minutes',
		model: 35,
		min: 25,
		max: 45,
	},
	thousandfoldCircuits: {
		name: 'Circuits further with 1,000 times the power',
		model: 24,
		min: 21,
		max: 27,
	},
	thousandfoldLength: within(15, {
		name: 'Run length with 1,000 times the power, compared with before',
		model: 1,
	}),
} satisfies Record<string, Target>;

/** Allows a value to be this many percent below or above the model. */
export function within(percent: number, target: Pick<Target, 'name' | 'model'>): Target {
	const margin = (target.model * percent) / 100;
	return { ...target, min: target.model - margin, max: target.model + margin };
}

/** Describes how a value misses its target, or returns null when it's allowed. Null never is. */
export function describeMiss(target: Target, actual: number | null): string | null {
	if (actual !== null && actual >= target.min && actual <= target.max) return null;
	return (
		`${target.name}: got ${actual ?? 'never'}, ` +
		`allowed ${target.min} to ${target.max}, model ${target.model}`
	);
}
