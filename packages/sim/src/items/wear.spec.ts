import { expect, it } from 'vitest';
import { wearBand } from './index.ts';

it.each([
	[0, 'Factory New'],
	[0.049999, 'Factory New'],
	[0.05, 'Minimal Wear'],
	[0.2, 'Field-Tested'],
	[0.5, 'Well-Worn'],
	[0.8, 'Battle-Scarred'],
	[1, 'Battle-Scarred'],
])('calls a wear of %d %s', (wear, band) => {
	expect(wearBand(wear)).toBe(band);
});
