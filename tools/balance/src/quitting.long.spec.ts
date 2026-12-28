import { expect, it } from 'vitest';
import { playSeeds } from './long-game.fixture.ts';
import { geometricMean } from './study-report.ts';
import type { ScenarioName } from './study.ts';

it('takes at least twice as long to get strong when leaving every run after a few cups', () => {
	// Whoever isn't strong enough by then counts as if they were, so the test can only be too kind.
	const hours = 15;
	const hoursUntilStrong = (scenario: ScenarioName) => {
		const games = playSeeds(scenario, 6, { until: { strength: 50 }, hours });
		return geometricMean(games.map(({ runs }) => Math.min(runs.at(-1)!.hours, hours)));
	};
	const staying = hoursUntilStrong('typical');
	expect(hoursUntilStrong('quitsAfter1Cup')).toBeGreaterThan(2 * staying);
	expect(hoursUntilStrong('quitsAfter8Cups')).toBeGreaterThan(2 * staying);
});
