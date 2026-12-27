import type { Num } from '../num.ts';
import { levelPrice } from '../price.ts';

/**
 * How many levels the money pays for at once. It searches with `levelPrice` itself, because a
 * formula with logarithms could round to one level more than the player can pay for.
 */
export function affordableLevels(
	money: Num,
	baseCost: Num | number | string,
	growth: number,
	level: number,
): number {
	const canPay = (count: number) => money.gte(levelPrice(baseCost, growth, level, count));
	if (!canPay(1)) return 0;

	// Free levels would never end, and a save only takes levels that are safe integers.
	const limit = Number.MAX_SAFE_INTEGER - level;
	let affordable = 1;
	let tooMany = 2;
	while (tooMany <= limit && canPay(tooMany)) {
		affordable = tooMany;
		tooMany *= 2;
	}
	tooMany = Math.min(tooMany, limit + 1);
	while (tooMany - affordable > 1) {
		const middle = affordable + Math.floor((tooMany - affordable) / 2);
		if (canPay(middle)) affordable = middle;
		else tooMany = middle;
	}
	return affordable;
}
