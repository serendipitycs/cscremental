import { describe, expect, it } from 'vitest';
import { playStudy } from './study-pool.ts';
import { compareSpeed, geometricMean, LATER_RUNS_FROM } from './study-report.ts';
import type { ScenarioName, StudyJob } from './study.ts';
import {
	ACTIVE_LIMIT,
	average,
	describeMiss,
	LONG_GAME_TARGETS,
	within,
	type LongGameTargets,
	type Target,
} from './targets.ts';

const toRun100 = { until: { ascensions: 100 }, hours: 100 } as const;
const toCircuit85 = { until: { circuit: 85 }, hours: 100 } as const;
/** Whoever isn't strong enough by then counts as if they were, so that test can only be too kind. */
const HOURS_TO_GET_STRONG = 20;
const untilStrong = { until: { strength: 50 }, hours: HOURS_TO_GET_STRONG } as const;

/** Played before any test starts, because every core helps. The longest games go first. */
const jobs = {
	typical: games('typical', 5, toRun100),
	idle: games('idle', 5, toRun100),
	active: games('fullFocus', 8, toCircuit85),
	inactive: games('idleAllNodes', 8, toCircuit85),
	leaving: games('quitsAfter8Cups', 8, untilStrong),
	staying: games('typical', 8, untilStrong),
};
const played = await playStudy(Object.values(jobs).flat());
const resultsOf = (group: keyof typeof jobs) => {
	const all = Object.values(jobs).flat();
	return jobs[group].map((job) => played[all.indexOf(job)]!);
};

function games(scenario: ScenarioName, count: number, change: StudyJob['change']): StudyJob[] {
	return Array.from({ length: count }, (_, index) => ({ scenario, seed: `long-${index}`, change }));
}

describe.each([
	{ name: 'a typical player', group: 'typical', targets: LONG_GAME_TARGETS.typical },
	{ name: 'an idle player', group: 'idle', targets: LONG_GAME_TARGETS.idle },
] as const satisfies readonly { name: string; group: string; targets: LongGameTargets }[])(
	'100 ascensions of $name',
	({ group, targets }) => {
		const games = resultsOf(group);
		const runs = games.flatMap((game) => game.runs.slice(LATER_RUNS_FROM - 1));
		const expectOnTarget = (target: Target, values: readonly number[]) =>
			expect(describeMiss(target, average(values))).toBeNull();

		it('finishes them all', () => {
			expect(games.map((game) => game.runs.length)).toEqual(games.map(() => 100));
		});

		it('keeps later runs as long as designed', () => {
			const minutes = runs.map((run) => run.minutes);
			expectOnTarget(targets.minutes, minutes);
			// Before that, one lucky item can carry a team 13 circuits further while a run is still going on.
			const settled = runs.filter(({ run }) => run >= 10);
			const longest = Math.max(...settled.map((run) => run.minutes));
			expect(longest).toBeLessThanOrEqual(targets.longestMinutes);
		});

		it('brings the team back to the top rank quickly', () => {
			expectOnTarget(
				targets.climbMinutes,
				runs.map((run) => run.climbMinutes ?? Infinity),
			);
		});

		it('sells as many cases as designed', () => {
			expectOnTarget(
				targets.casesBought,
				runs.map((run) => run.casesBought),
			);
		});

		it('pays most of the Renown before a run ends by itself', () => {
			expect(Math.min(...runs.map((run) => run.renownShare))).toBeGreaterThanOrEqual(0.65);
		});

		it('always has something to buy within a few minutes', () => {
			expect(Math.max(...runs.map((run) => run.longestWait))).toBeLessThanOrEqual(5);
		});

		it('has as much to buy after 100 ascensions as after 20', () => {
			const levels = (from: number, to: number) =>
				average(
					games.flatMap((game) => game.runs.slice(from - 1, to).map((run) => run.levelsBought)),
				);
			const name = 'Levels bought per run, runs 91 to 100 compared with 21 to 30';
			expectOnTarget(within(15, { name, model: 1 }), [levels(91, 100) / levels(21, 30)]);
		});

		it.each(targets.circuits)('climbs the circuits as designed: $name', (target) => {
			const best = games.map((game) =>
				Math.max(...game.runs.slice(0, target.run).map((run) => run.circuit)),
			);
			expectOnTarget(target, best);
		});
	},
);

it('rewards perfect aim, but never too much, against idling with the same tree', () => {
	const span = { from: 60, to: 85 };
	const speed = compareSpeed(resultsOf('active'), resultsOf('inactive'), span);
	expect(speed?.ratio).toBeGreaterThan(1);
	expect(speed?.ratio).toBeLessThanOrEqual(ACTIVE_LIMIT);
});

it('takes at least twice as long to get strong when leaving every run after 8 cups', () => {
	const hours = (group: 'leaving' | 'staying') =>
		geometricMean(
			resultsOf(group).map(({ runs }) => Math.min(runs.at(-1)!.hours, HOURS_TO_GET_STRONG)),
		);
	expect(hours('leaving')).toBeGreaterThan(2 * hours('staying'));
});
