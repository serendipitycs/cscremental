import { describe, expect, it } from 'vitest';
import { playSeeds } from './long-game.fixture.ts';
import { geometricMean } from './study-report.ts';
import type { ScenarioName } from './study.ts';

describe('leaving every run after 8 cups', () => {
	// Whoever isn't strong enough by then counts as if they were, so the test can only be too kind.
	const hours = 20;
	const hoursUntilStrong = (scenario: ScenarioName) => {
		const games = playSeeds(scenario, 8, { until: { strength: 50 }, hours });
		return geometricMean(games.map(({ runs }) => Math.min(runs.at(-1)!.hours, hours)));
	};
	const leaving = hoursUntilStrong('quitsAfter8Cups');
	const staying = hoursUntilStrong('typical');

	it('takes at least twice as long to get strong', () => {
		expect(leaving).toBeGreaterThan(2 * staying);
	});
});
