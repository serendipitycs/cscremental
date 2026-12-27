import { num, type Num } from './num.ts';

/** The price of the next `count` levels, when each one costs `growth` times the one before. */
export function levelPrice(
	baseCost: Num | number | string,
	growth: number,
	level: number,
	count = 1,
): Num {
	const next = num(growth).pow(level).mul(baseCost);
	if (count === 1) return next;
	if (growth === 1) return next.mul(count);
	return next.mul(
		num(growth)
			.pow(count)
			.sub(1)
			.div(growth - 1),
	);
}
