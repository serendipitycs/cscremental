import { expect, it } from 'vitest';
import { rankOf } from './index.ts';

it.each([
	[1000, 'rookie'],
	[1099.9, 'rookie'],
	[1100, 'regular'],
	[1349, 'contender'],
	[2000, 'legend'],
])('ranks a Caliber of %d as %s', (caliber, id) => {
	expect(rankOf(caliber).id).toBe(id);
});
