import { samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { isFocusUnlocked } from './focus.ts';

describe('isFocusUnlocked', () => {
	it('waits for the first recruit, although shooting already fills the bar', () => {
		expect(samples.aiming.session.range.focus).toBeGreaterThan(0);
		expect(isFocusUnlocked(samples.start)).toBe(false);
		expect(isFocusUnlocked(samples.aiming)).toBe(false);
		expect(isFocusUnlocked(samples.twoRecruits)).toBe(true);
	});

	it('stays unlocked in a later run, before anyone is signed', () => {
		expect(isFocusUnlocked(samples.newTeam)).toBe(true);
	});
});
