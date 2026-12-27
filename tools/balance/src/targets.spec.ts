import { describe, expect, it } from 'vitest';
import { describeMiss, within } from './targets.ts';

describe('describeMiss', () => {
	const target = within(10, { name: 'First ascension in minutes', model: 80 });

	it.each([72, 80, 88])('allows %d', (actual) => {
		expect(describeMiss(target, actual)).toBeNull();
	});

	it.each([71.9, 88.1, NaN, Infinity])('rejects %d', (actual) => {
		expect(describeMiss(target, actual)).toBe(
			`First ascension in minutes: got ${actual}, allowed 72 to 88, model 80`,
		);
	});

	it('rejects something that never happened', () => {
		expect(describeMiss(target, null)).toContain('got never');
	});
});
