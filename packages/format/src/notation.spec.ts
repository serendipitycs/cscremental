import { num } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { notations } from './notation.ts';

const { standard, letters } = notations;

describe('both notations', () => {
	const cases: [string, string][] = [
		['0', '0'],
		['1e-400', '0.00'],
		['0.004', '0.00'],
		['0.25', '0.25'],
		['0.999', '1.00'],
		['1', '1.00'],
		['9.99', '9.99'],
		['9.996', '10.0'],
		['12.34', '12.3'],
		['99.96', '100'],
		['999.4', '999'],
		['999.6', '1.00K'],
		['1025', '1.03K'],
		['1234', '1.23K'],
		['12345', '12.3K'],
		['123456', '123K'],
		['999499', '999K'],
		['999500', '1.00M'],
		['4.56e6', '4.56M'],
		['999.9e6', '1.00B'],
		['7.89e9', '7.89B'],
		['999.9e9', '1.00T'],
		['1.23e12', '1.23T'],
		['999.4e12', '999T'],
		['1e1000000', 'e1.00M'],
		['9.99e1234567', 'e1.23M'],
		['1e999999999', 'e1.00B'],
	];
	it.each(cases)('show %s as %s', (input, output) => {
		expect(standard(num(input))).toBe(output);
		expect(letters(num(input))).toBe(output);
	});

	it('keep three digits and never shrink while a number counts up', () => {
		for (const notation of [standard, letters]) {
			let previous = 0;
			for (let value = 1; value < 9.99e14; value *= 1.003) {
				const text = notation(num(value));
				expect(text.replace(/\D/g, '')).toHaveLength(3);
				expect(text).toMatch(/^(\d\.\d\d|\d\d\.\d|\d{3})[KMBT]?$/);
				const shown = toNumber(text);
				expect(shown).toBeGreaterThanOrEqual(previous);
				previous = shown;
			}
		}
	});
});

describe('standard notation', () => {
	it.each([
		['999.6e12', '1.00e15'],
		['1.5e30', '1.50e30'],
		['4.56e78', '4.56e78'],
		['9.999e400', '1.00e401'],
		['9.99e999999', '9.99e999999'],
		['9.999e999999', 'e1.00M'],
		['1e8000000000000000', 'e8.00e15'],
	])('shows %s as %s', (input, output) => {
		expect(standard(num(input))).toBe(output);
	});
});

describe('letter notation', () => {
	it.each([
		['999.6e12', '1.00aa'],
		['1.234e16', '12.3aa'],
		['999.6e15', '1.00ab'],
		['1e90', '1.00az'],
		['1e93', '1.00ba'],
		['1e2040', '1.00zz'],
		['999.6e2040', '1.00aaa'],
		['1e54768', '1.00zzz'],
		['1e54771', '1.00aaaa'],
		['9.999e999999', 'e1.00M'],
		['1e8000000000000000', 'e8.00aa'],
	])('shows %s as %s', (input, output) => {
		expect(letters(num(input))).toBe(output);
	});
});

function toNumber(text: string): number {
	const powers: Record<string, string> = { K: 'e3', M: 'e6', B: 'e9', T: 'e12' };
	return Number(text.replace(/[KMBT]/, (suffix) => powers[suffix] ?? ''));
}
