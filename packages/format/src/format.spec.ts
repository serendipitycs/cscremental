import { num } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { formatMultiplier, formatNum, formatWhole } from './format.ts';
import { notations } from './notation.ts';

describe('formatNum', () => {
	it('uses the notation it is given and adds the sign itself', () => {
		const notation = () => 'many';
		expect(formatNum(num('1e500'), notation)).toBe('many');
		expect(formatNum(num('-1e500'), notation)).toBe('-many');
	});

	it.each([
		['-1234', '-1.23K'],
		['-999999', '-1.00M'],
		['-4.56e78', '-4.56e78'],
		['-0.25', '-0.25'],
		['-0.004', '0.00'],
	])('shows %s as %s', (input, output) => {
		expect(formatNum(num(input))).toBe(output);
	});

	it('shows negative zero without a sign', () => {
		expect(formatNum(num(0).neg())).toBe('0');
	});
});

describe('formatMultiplier', () => {
	it.each([
		['7', '×7'],
		['1.25', '×1.25'],
		['1.5', '×1.5'],
		['100', '×100'],
		['1000', '×1K'],
		['1025', '×1.03K'],
		['1.8e15', '×1.8e15'],
		['1e100', '×1e100'],
		['1.5e1200000', '×e1.2M'],
	])('shows %s as %s', (input, output) => {
		expect(formatMultiplier(num(input))).toBe(output);
	});

	it('uses the notation it is given', () => {
		expect(formatMultiplier(num('2e15'), notations.letters)).toBe('×2aa');
	});
});

describe('formatWhole', () => {
	it.each([
		['0', '0'],
		['1', '1'],
		['10', '10'],
		// What adding up can leave of a whole number.
		['29.999999999999996', '30'],
		['999', '999'],
		['1000', '1.00K'],
		['42730', '42.7K'],
		['1e400', '1.00e400'],
		['-10', '-10'],
		['-1234', '-1.23K'],
	])('shows %s as %s', (input, output) => {
		expect(formatWhole(num(input))).toBe(output);
	});

	it('uses the notation it is given', () => {
		expect(formatWhole(num('2e15'), notations.letters)).toBe('2.00aa');
	});
});
