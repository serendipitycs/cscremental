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
 */
export const TARGETS = {
	typicalAscension: within(15, {
		name: 'First ascension of a typical player, in minutes',
		model: 80,
	}),
	idleAscension: within(15, {
		name: 'First ascension of a player who idles once the team is full, in minutes',
		model: 87,
	}),
	typicalSubOut: within(15, {
		name: 'Subbing out unlocked for a typical player, in minutes',
		model: 58,
	}),
	aimingShare: {
		name: 'Part of the income from aiming around minute 30, for a typical player',
		model: 0.76,
		min: 0.75,
		max: 1,
	},
	regularCups: exactly({ name: 'Cups won until Regular, without traits', model: 2 }),
	contenderCups: exactly({ name: 'Cups won until Contender, without traits', model: 4 }),
	starCups: exactly({ name: 'Cups won until Star, without traits', model: 6 }),
	legendCups: exactly({ name: 'Cups won until Legend, without traits', model: 8 }),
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

/** Drops and traits are luck, so one run may stray further from the model than the average. */
export function forSingleRun({ name, model }: Target): Target {
	return within(25, { name: `${name}, in a single run`, model });
}

export function exactly(target: Pick<Target, 'name' | 'model'>): Target {
	return within(0, target);
}

/** Describes how a value misses its target, or returns null when it's allowed. Null never is. */
export function describeMiss(target: Target, actual: number | null): string | null {
	if (actual !== null && actual >= target.min && actual <= target.max) return null;
	return (
		`${target.name}: got ${actual ?? 'never'}, ` +
		`allowed ${target.min} to ${target.max}, model ${target.model}`
	);
}
