import { describe, expect, it } from 'vitest';
import { num, parseNum, serializeNum } from './num.ts';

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

	it.each(['', 'NaN', 'Infinity', '12abc', '1e'])('rejects %j', (text) => {
		expect(parseNum(text)).toBeNull();
	});
});
