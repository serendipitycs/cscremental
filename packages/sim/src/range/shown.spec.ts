import { describe, expect, it } from 'vitest';
import { samples } from '../samples.fixture.ts';
import type { GameState } from '../state.ts';
import { isAimUpgradeShown } from './index.ts';

const shown = (state: GameState, id: string) => isAimUpgradeShown(state, id);

const withLevels = (upgradeLevels: Record<string, number>) => ({
	...samples.start,
	run: { ...samples.start.run, upgradeLevels },
});

describe('isAimUpgradeShown', () => {
	it('starts a first run with only Grip', () => {
		expect(shown(samples.start, 'hit-pay')).toBe(true);
		for (const id of [
			'extra-targets',
			'auto-reload',
			'forgiving-hitbox',
			'hold-to-fire',
			'bonus-bots',
		]) {
			expect(shown(samples.start, id), id).toBe(false);
		}
	});

	it('opens the next upgrade after each early milestone', () => {
		expect(shown(withLevels({ 'hit-pay': 1 }), 'extra-targets')).toBe(true);
		expect(shown(withLevels({ 'hit-pay': 1 }), 'auto-reload')).toBe(false);
		expect(shown(withLevels({ 'extra-targets': 1 }), 'auto-reload')).toBe(true);
		expect(shown(withLevels({ 'auto-reload': 1 }), 'forgiving-hitbox')).toBe(true);
		expect(shown(withLevels({ 'auto-reload': 1 }), 'hold-to-fire')).toBe(true);
		expect(shown(withLevels({ 'auto-reload': 1 }), 'bonus-bots')).toBe(false);
		const recruited: GameState = {
			...samples.start,
			run: { ...samples.start.run, recruits: samples.twoRecruits.run.recruits },
		};
		expect(shown(recruited, 'bonus-bots')).toBe(true);
	});

	it('never hides an upgrade the player already bought', () => {
		expect(shown(withLevels({ 'forgiving-hitbox': 2 }), 'forgiving-hitbox')).toBe(true);
		expect(shown(withLevels({ 'bonus-bots': 1 }), 'bonus-bots')).toBe(true);
		expect(shown(withLevels({ 'hold-to-fire': 1 }), 'hold-to-fire')).toBe(true);
	});

	it('shows every upgrade after the first ascension', () => {
		const later = {
			...samples.start,
			permanent: { ...samples.start.permanent, ascensions: 1 },
		};
		expect(shown(later, 'bonus-bots')).toBe(true);
		expect(shown(later, 'hold-to-fire')).toBe(true);
	});
});
