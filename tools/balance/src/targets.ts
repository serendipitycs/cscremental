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

/** What 100 ascensions of one player should look like, on average over several seeds. */
export interface LongGameTargets {
	/** From ascension 5 on, like all but the circuits. */
	readonly minutes: Target;
	/** No single run may take longer, from ascension 10 on. */
	readonly longestMinutes: number;
	readonly climbMinutes: Target;
	readonly casesBought: Target;
	/** The best circuit after so many runs. Luck moves the early ones most. */
	readonly circuits: readonly (Target & { readonly run: number })[];
}

/**
 * From measurements of the finished rules. Sylvie approved these ranges on Dec 28, 2026, the
 * current `longestMinutes` on Dec 29, and the typical climb after cup kills on Dec 30.
 * `model` is what was measured here. The design's model came close, but its idle runs were shorter.
 */
export const LONG_GAME_TARGETS = {
	typical: {
		minutes: within(10, { name: 'Length of a later run, in minutes', model: 38.7 }),
		longestMinutes: 100,
		climbMinutes: within(15, { name: 'Minutes until everyone has the top rank', model: 6.28 }),
		casesBought: within(10, { name: 'Cases bought per later run', model: 32.7 }),
		circuits: [
			bestCircuit(10, 62, 7),
			bestCircuit(20, 75, 6),
			bestCircuit(50, 90, 5),
			bestCircuit(100, 101, 4),
		],
	},
	idle: {
		minutes: within(10, { name: 'Length of a later run, in minutes', model: 33.4 }),
		longestMinutes: 85,
		climbMinutes: within(15, { name: 'Minutes until everyone has the top rank', model: 8.25 }),
		casesBought: within(10, { name: 'Cases bought per later run', model: 27.6 }),
		circuits: [
			bestCircuit(10, 51, 7),
			bestCircuit(20, 67, 6),
			bestCircuit(50, 83, 5),
			bestCircuit(100, 95, 4),
		],
	},
} satisfies Record<string, LongGameTargets>;

/**
 * How many times as fast as an idle player with the same tree anyone can be. Sylvie approved this on
 * Dec 28, 2026.
 */
export const ACTIVE_LIMIT = 1.5;

function bestCircuit(run: number, model: number, margin: number) {
	const name = `Best circuit after ${run} runs`;
	return { name, run, model, min: model - margin, max: model + margin };
}

/** Allows a value to be this many percent below or above the model. */
export function within(percent: number, target: Pick<Target, 'name' | 'model'>): Target {
	const margin = (target.model * percent) / 100;
	return { ...target, min: target.model - margin, max: target.model + margin };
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

/**
 * How the daily check judges many runs of the same player. Luck hardly moves the average of 60 runs, so
 * a change in pace shows there first. The other limits catch a wider spread and a single broken run.
 *
 * Measured with 400 runs per player, luck alone breaks them less than about once in a hundred
 * times. If every run had to be within 25%, it would be 43 times in a hundred.
 */
export const MANY_RUNS = {
	runs: 60,
	/** In percent, how far the average may be from the model. */
	average: 10,
	/** In percent. Up to `unusualRuns` runs may be further away than this. */
	usual: 25,
	unusualRuns: 6,
	/** In percent. No run may be further away than this. */
	furthest: 40,
} as const;

/** Describes how many runs together miss a target. Empty when they're all allowed. */
export function describeMisses(
	{ name, model }: Pick<Target, 'name' | 'model'>,
	values: readonly number[],
): string[] {
	const missesOf = (percent: number, suffix: string) => {
		const target = within(percent, { name: `${name}, ${suffix}`, model });
		return values.map((value) => describeMiss(target, value)).filter((miss) => miss !== null);
	};
	const averageTarget = within(MANY_RUNS.average, { name: `${name}, on average`, model });
	const averageMiss = describeMiss(averageTarget, average(values));
	const unusual = missesOf(MANY_RUNS.usual, 'in an unusual run');
	return [
		...(averageMiss === null ? [] : [averageMiss]),
		...(unusual.length > MANY_RUNS.unusualRuns ? unusual : []),
		...missesOf(MANY_RUNS.furthest, 'in a single run'),
	];
}

export function average(values: readonly number[]): number {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}
