import { loadContent } from '@cscremental/content/node';
import { expect, it } from 'vitest';
import { simulate } from './simulate.ts';
import { describeMiss, TARGETS } from './targets.ts';

it('keeps finding something to buy for a week', () => {
	const { longestWait } = simulate(loadContent(), {
		seconds: 7 * 24 * 60 * 60,
		actionsPerSecond: 2,
		seed: 'balance',
	});
	const hours = (longestWait.to - longestWait.from) / 3600;
	expect(describeMiss(TARGETS.firstWeekLongestWait, hours)).toBeNull();
});
