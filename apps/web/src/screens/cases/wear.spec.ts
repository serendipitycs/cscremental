import { describe, expect, it } from 'vitest';
import { formatWear, wearBand, wearRange } from './wear.ts';

describe('wear', () => {
	it('has five bands', () => {
		expect([0, 0.05, 0.2, 0.5, 0.8, 1].map(wearBand)).toEqual([
			'Mint',
			'Clean',
			'Handled',
			'Scuffed',
			'Battered',
			'Battered',
		]);
	});

	it('shows four digits that never contradict the band', () => {
		expect(formatWear(0.0731)).toBe('0.0731');
		expect(formatWear(0)).toBe('0.0000');
		expect(formatWear(0.000001)).toBe('0.0000');
		expect(formatWear(0.049999)).toBe('0.0499');
		expect(wearBand(0.049999)).toBe('Mint');
	});

	it('narrows down with each digit', () => {
		expect(wearRange(0.0731, 0)).toEqual({ from: 0, to: 1 });
		expect(wearRange(0.0731, 1)).toEqual({ from: 0, to: 0.1 });
		expect(wearRange(0.0731, 2).from).toBe(0.07);
		expect(wearRange(0.0731, 2).to).toBeCloseTo(0.08);
		expect(wearRange(0.9731, 1)).toEqual({ from: 0.9, to: 1 });
	});
});
