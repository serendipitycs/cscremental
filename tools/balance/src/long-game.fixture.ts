import { loadContent } from '@cscremental/content/node';
import { describe, expect, it } from 'vitest';
import { playScenario, type ScenarioName, type StudyGame } from './study.ts';
import { LATER_RUNS_FROM } from './study-report.ts';
import { average, describeMiss, within, type LongGameTargets, type Target } from './targets.ts';

const HUNDRED_RUNS = { until: { ascensions: 100 }, hours: 100 } as const;

export function playSeeds(
	scenario: ScenarioName,
	count: number,
	change: Parameters<typeof playScenario>[3],
): StudyGame[] {
	const content = loadContent();
	return Array.from({ length: count }, (_, index) =>
		playScenario(content, scenario, `long-${index}`, change),
	);
}

/** Tests 100 ascensions. Each player has a file of their own, because files run beside each other. */
export function testHundredAscensions(scenario: ScenarioName, targets: LongGameTargets): void {
	describe(`100 ascensions, ${scenario}`, () => {
		const games = playSeeds(scenario, 6, HUNDRED_RUNS);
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
	});
}
