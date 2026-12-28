import { describe, expect, it } from 'vitest';
import { spareProgress } from './exchange.ts';

describe('spareProgress', () => {
	it.each([
		[0, 0, 0],
		[29, 0, 29],
		[30, 1, 0],
		[124, 4, 4],
	])('splits %i copies into %i items and %i left', (count, ready, rest) => {
		expect(spareProgress(count)).toEqual({ ready, rest });
	});
});
