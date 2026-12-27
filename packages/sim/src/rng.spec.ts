import { describe, expect, it } from 'vitest';
import { nextUint32, rollWeighted, seedRng } from './rng.ts';

describe('rng', () => {
	it('keeps producing the sequence that existing saves depend on', () => {
		let rng = seedRng('cscremental');
		const values: number[] = [];
		for (let count = 0; count < 5; count++) {
			const roll = nextUint32(rng);
			values.push(roll.value);
			rng = roll.rng;
		}
		expect(values).toMatchInlineSnapshot(`
      [
        2824255513,
        690344571,
        1764240267,
        2055527564,
        2324436072,
      ]
    `);
	});

	it('follows the weights', () => {
		const entries = [
			{ name: 'common', weight: 9 },
			{ name: 'rare', weight: 1 },
		];
		const rolls = 100_000;
		let rng = seedRng('weights');
		let rare = 0;
		for (let count = 0; count < rolls; count++) {
			const roll = rollWeighted(rng, entries);
			if (roll.value.name === 'rare') rare++;
			rng = roll.rng;
		}
		expect(rare / rolls).toBeCloseTo(0.1, 2);
	});
});
