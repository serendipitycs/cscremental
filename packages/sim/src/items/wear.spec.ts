import { expect, it } from 'vitest';
import { wearBand } from './index.ts';

it.each([
	[0, 'Mint'],
	[0.049999, 'Mint'],
	[0.05, 'Clean'],
	[0.2, 'Handled'],
	[0.5, 'Scuffed'],
	[0.8, 'Battered'],
	[1, 'Battered'],
])('calls a wear of %d %s', (wear, band) => {
	expect(wearBand(wear)).toBe(band);
});
