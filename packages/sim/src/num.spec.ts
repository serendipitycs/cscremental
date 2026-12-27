import { describe, expect, it } from 'vitest';
import { num, parseNum, serializeNum } from './num.ts';
import { nextUint32, seedRng } from './rng.ts';

describe('num', () => {
	it('handles values far beyond a JavaScript number', () => {
		expect(serializeNum(num('1e400').mul('2e500'))).toBe('2e900');
	});

	it.each(['0', '0.1', '123456.789', '1.2345678901234567e308', '9.99e5000'])(
		'reads back exactly what it wrote for %s',
		(text) => {
			const value = num(text);
			const restored = parseNum(serializeNum(value));
			expect(restored?.mantissa).toBe(value.mantissa);
			expect(restored?.exponent).toBe(value.exponent);
		},
	);

	it('reads back exactly at every size', () => {
		let rng = seedRng('round trip');
		const next = () => {
			const roll = nextUint32(rng);
			rng = roll.rng;
			return roll.value / 2 ** 32;
		};
		for (let count = 0; count < 10_000; count++) {
			const exponent = Math.floor(10 ** (next() * 15));
			const value = num(`${1 + next() * 8.9}e${exponent}`).mul(1 + next());
			const restored = parseNum(serializeNum(value));
			expect([restored?.mantissa, restored?.exponent]).toEqual([value.mantissa, value.exponent]);
		}
	});

	it.each(['', 'NaN', 'Infinity', '12abc', '1e'])('rejects %j', (text) => {
		expect(parseNum(text)).toBeNull();
	});
});
