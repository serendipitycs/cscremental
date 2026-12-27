import { num } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { formatNum } from './format.ts';
import { scientificNotation } from './notation.ts';

describe('formatNum', () => {
	it('uses the notation it is given and adds the sign itself', () => {
		const notation = () => 'many';
		expect(formatNum(num('1e500'), notation)).toBe('many');
		expect(formatNum(num('-1e500'), notation)).toBe('-many');
	});
});

describe('scientificNotation', () => {
	it.each([
		['0', '0'],
		['12.34', '12.3'],
		['999.99', '1,000'],
		['123456', '123,456'],
		['999999.4', '999,999'],
		['999999.9', '1.00e6'],
		['1.5e30', '1.50e30'],
		['9.999e400', '1.00e401'],
		['1.234e1000000', '1.23e1000000'],
	])('shows %s as %s', (input, output) => {
		expect(scientificNotation(num(input))).toBe(output);
	});
});
