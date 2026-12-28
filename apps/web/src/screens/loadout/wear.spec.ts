import { describe, expect, it } from 'vitest';
import { wearBand, wearText } from './wear.ts';

describe('wearBand', () => {
	it.each([
		[0, 'Mint'],
		[0.049999, 'Mint'],
		[0.05, 'Clean'],
		[0.2, 'Handled'],
		[0.5, 'Scuffed'],
		[0.8, 'Battered'],
		[1, 'Battered'],
	])('puts %d in %s', (wear, band) => {
		expect(wearBand(wear)).toBe(band);
	});
});

describe('wearText', () => {
	it.each([
		[0, '0.0000'],
		[0.0731, '0.0731'],
		[0.049996, '0.0499'],
		[0.999999, '0.9999'],
	])('shows %d as %s', (wear, text) => {
		expect(wearText(wear)).toBe(text);
	});
});
