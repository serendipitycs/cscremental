import { expect, it } from 'vitest';
import { wearText } from './wear.ts';

it.each([
	[0, '0.0000'],
	[0.0731, '0.0731'],
	[0.049996, '0.0499'],
	[0.999999, '0.9999'],
])('shows %d as %s', (wear, text) => {
	expect(wearText(wear)).toBe(text);
});
