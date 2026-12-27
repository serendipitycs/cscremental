import { num } from '@cscremental/sim';
import { expect, describe, it } from 'vitest';
import { bestOption, type Option } from './buy.ts';

const option = (seat: 'entry' | 'support' | 'rifler', price: number, gain: number | null) =>
	({
		command: { type: 'train', seat, levels: 1 },
		price: num(price),
		gain: gain === null ? null : num(gain),
	}) satisfies Option;
const budget = (money: number, income: number, cupFee: number | null = null) => ({
	money: num(money),
	income: num(income),
	cupFee: cupFee === null ? null : num(cupFee),
});

describe('bestOption', () => {
	it('counts the time to afford it and to earn it back', () => {
		const cheap = option('entry', 100, 1);
		const strong = option('support', 300, 10);
		// 100 / income + 100 against 300 / income + 30.
		expect(bestOption([cheap, strong], budget(0, 10))).toBe(strong);
		expect(bestOption([cheap, strong], budget(0, 1))).toBe(cheap);
	});

	it('skips what would not pay off before the next cup', () => {
		const slow = option('entry', 100, 1);
		expect(bestOption([slow], budget(0, 10, 2000))).toBe(slow);
		expect(bestOption([slow], budget(0, 10, 900))).toBeNull();
	});

	it('signs a recruit even when that delays a cup', () => {
		const recruit = option('rifler', 500, null);
		expect(bestOption([option('entry', 100, 1), recruit], budget(0, 10, 900))).toBe(recruit);
	});

	it('buys nothing useless, and nothing without an income', () => {
		expect(bestOption([option('entry', 1, 0)], budget(10, 10))).toBeNull();
		expect(bestOption([option('entry', 1, 1)], budget(10, 0))).toBeNull();
	});
});
