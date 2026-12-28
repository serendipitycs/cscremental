import { describe, expect, it } from 'vitest';
import { describeMiss, describeMisses, MANY_RUNS, within } from './targets.ts';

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

describe('describeMisses', () => {
	const target = { name: 'First ascension in minutes', model: 100 };
	/** The given runs, and enough others at `usual` to make 60. */
	const missesOf = (runs: readonly number[], usual = 100) =>
		describeMisses(target, [...runs, ...Array<number>(MANY_RUNS.runs - runs.length).fill(usual)]);

	it('allows an average within 10%', () => {
		expect(missesOf([], 90)).toEqual([]);
		expect(missesOf([], 110)).toEqual([]);
		expect(missesOf([], 89)).toEqual([
			'First ascension in minutes, on average: got 89, allowed 90 to 110, model 100',
		]);
		expect(missesOf([], 111)).toHaveLength(1);
	});

	it('allows up to 6 runs beyond 25%, and lists all of them when there are more', () => {
		expect(missesOf([70, 70, 70, 130, 130, 130])).toEqual([]);
		const misses = missesOf([70, 70, 70, 70, 130, 130, 130]);
		expect(misses).toHaveLength(7);
		expect(misses[0]).toContain('in an unusual run: got 70, allowed 75 to 125');
	});

	it('allows no run beyond 40%', () => {
		expect(missesOf([60, 140])).toEqual([]);
		expect(missesOf([59, 141])).toEqual([
			'First ascension in minutes, in a single run: got 59, allowed 60 to 140, model 100',
			'First ascension in minutes, in a single run: got 141, allowed 60 to 140, model 100',
		]);
	});

	it('rejects a run that never got there', () => {
		expect(missesOf([Infinity])).not.toEqual([]);
	});
});
