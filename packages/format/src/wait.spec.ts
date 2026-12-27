import { num } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { formatReadyIn, formatWait } from './wait.ts';

describe('formatWait', () => {
	it.each([
		[-5, '0s'],
		[0, '0s'],
		[0.01, '1s'],
		[40, '40s'],
		[59.2, '1m 00s'],
		[309, '5m 09s'],
		[3599, '59m 59s'],
		[3599.5, '1h 00m'],
		[3601, '1h 01m'],
		[7500, '2h 05m'],
		[86_340, '23h 59m'],
		[86_341, '1d 00h'],
		[273_600, '3d 04h'],
		[31_536_000, '365d 00h'],
		[31_536_001, 'over a year'],
	])('shows %s seconds as %s', (seconds, output) => {
		expect(formatWait(seconds)).toBe(output);
	});

	it('handles waits beyond ordinary numbers', () => {
		expect(formatWait(num('1e400'))).toBe('over a year');
		expect(formatWait(num('1e-400'))).toBe('1s');
	});
});

describe('formatReadyIn', () => {
	const readyIn = (price: string, money: string, perSecond: string) =>
		formatReadyIn({ price: num(price), money: num(money), perSecond: num(perSecond) });

	it('shows the wait at the current income', () => {
		expect(readyIn('100', '60', '1')).toBe('ready in 40s');
		expect(readyIn('5e400', '1e400', '1e398')).toBe('ready in 6m 40s');
	});

	it('says ready only once the price is affordable', () => {
		expect(readyIn('100', '99.99', '1000')).toBe('ready in 1s');
		expect(readyIn('1e20', '99999999999999990000', '1')).toBe('ready in 1s');
		expect(readyIn('100', '100', '0')).toBe('ready');
	});

	it('has no wait to show without income', () => {
		expect(readyIn('100', '60', '0')).toBeNull();
	});
});
