import type { Rarity } from '@cscremental/content';
import { RARITIES } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { revealSteps } from './reveal.ts';

const seconds = (rarity: Rarity) =>
	revealSteps(rarity, 1).reduce((sum, step) => sum + ('ms' in step ? step.ms : 0), 0) / 1000;

describe('revealSteps', () => {
	it('lights one lamp per rarity and never one above the drop', () => {
		const lit = (rarity: Rarity) =>
			revealSteps(rarity, 1).flatMap((step) => (step.phase === 'climb' ? step.lit : []));
		expect(lit('blue')).toEqual([0, 1]);
		expect(lit('gold')).toEqual([0, 1, 2, 3, 4, 5]);
	});

	it('shows the wear last, one digit at a time', () => {
		const steps = revealSteps('pink', 1);
		expect(
			steps.slice(-7).map((step) => (step.phase === 'wear' ? step.digits : step.phase)),
		).toEqual(['item', 0, 1, 2, 3, 4, 'done']);
	});

	it('takes longer the rarer the drop is', () => {
		const times = RARITIES.map(seconds);
		expect(times).toEqual([...times].sort((a, b) => a - b));
		expect(times[0]).toBeLessThan(3.5);
		expect(times[4]).toBeLessThan(8);
	});

	it('goes from the open case to the summary when there are several', () => {
		expect(
			revealSteps('purple', 14)
				.slice(-2)
				.map(({ phase }) => phase),
		).toEqual(['open', 'done']);
	});
});
