import { expect, it } from 'vitest';
import { num } from './num.ts';
import { levelPrice } from './price.ts';

it.each([1, 1.15, 2.5])(
	'prices several levels like buying them one by one at growth %d',
	(growth) => {
		let sum = num(0);
		for (let level = 7; level < 12; level++) sum = sum.add(levelPrice('1.2e4', growth, level));
		const together = levelPrice('1.2e4', growth, 7, 5);
		expect(together.div(sum).toNumber()).toBeCloseTo(1, 10);
	},
);

it('works beyond the range of a JavaScript number', () => {
	expect(levelPrice('1e400', 10, 5).exponent).toBe(405);
});
