import { num } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { formatNum } from './format.ts';

describe('formatNum', () => {
	it.each([
		['0', '0'],
		['12.34', '12.3'],
		['123456', '123,456'],
		['1.5e30', '1.50e30'],
	])('shows %s as %s', (input, output) => {
		expect(formatNum(num(input))).toBe(output);
	});
});
