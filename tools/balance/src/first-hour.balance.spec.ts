import { loadContent } from '@cscremental/content/node';
import { describe, expect, it } from 'vitest';
import { simulate } from './simulate.ts';
import { describeMiss, TARGETS } from './targets.ts';

describe('first hour', () => {
	const { checkpoints, longestWait } = simulate(loadContent(), {
		seconds: 60 * 60,
		actionsPerSecond: 2,
		seed: 'balance',
	});

	it('buys upgrades at the intended pace', () => {
		const upgrades = checkpoints.at(-1)?.upgradesBought ?? null;
		expect(describeMiss(TARGETS.firstHourUpgrades, upgrades)).toBeNull();
	});

	it('never waits too long for a purchase', () => {
		const minutes = (longestWait.to - longestWait.from) / 60;
		expect(describeMiss(TARGETS.firstHourLongestWait, minutes)).toBeNull();
	});
});
