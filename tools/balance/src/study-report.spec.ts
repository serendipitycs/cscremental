import { describe, expect, it } from 'vitest';
import type { StudyGame } from './study.ts';
import {
	compareSpeed,
	formatStudy,
	geometricMean,
	hoursTo,
	longestDrought,
	median,
} from './study-report.ts';

type StudyRun = StudyGame['runs'][number];

const run = (change: Partial<StudyRun>): StudyRun => ({
	run: 1,
	minutes: 30,
	hours: 1,
	circuit: 10,
	climbMinutes: 9,
	cupsWon: 12,
	casesBought: 25,
	casesOpened: 30,
	levelsBought: 2000,
	longestWait: 1.2,
	renown: 100,
	renownShare: 1,
	focus: 0.9,
	itemPower: 3,
	treePower: 2,
	strength: 40,
	...change,
});

const game = (change: Partial<StudyGame>): StudyGame => ({
	scenario: 'idle',
	seed: 'study',
	runs: [],
	hoursToCircuit: {},
	firstBought: {},
	...change,
});

const reaching60 = (...hours: number[]) => hours.map((at) => game({ hoursToCircuit: { 60: at } }));

const AT_60 = { from: 60, to: 60 };

describe('comparing speed', () => {
	it('divides the hours of the idle player by those of the active one', () => {
		const speed = compareSpeed(reaching60(5, 20), reaching60(15, 15), AT_60)!;
		expect(speed.ratio).toBeCloseTo(1.5);
		expect(speed.low).toBeLessThan(1.5);
		expect(speed.high).toBeGreaterThan(1.5);
	});

	it('has no margin when luck changes nothing', () => {
		const speed = compareSpeed(reaching60(10, 10), reaching60(14, 14), AT_60)!;
		expect([speed.low, speed.ratio, speed.high].map((value) => value.toFixed(6))).toEqual(
			Array(3).fill('1.400000'),
		);
	});

	it('gives nothing when anyone fell short of the circuit', () => {
		const some = [...reaching60(5), game({})];
		expect(hoursTo(some, 60)).toBeNull();
		expect(compareSpeed(some, reaching60(5, 6), AT_60)).toBeNull();
		expect(compareSpeed(reaching60(5, 6), [], AT_60)).toBeNull();
	});

	it('averages every circuit of a span', () => {
		const steady = game({ hoursToCircuit: { 60: 4, 61: 9 } });
		expect(hoursTo([steady], 60, 61)![0]).toBeCloseTo(6);
		expect(hoursTo([steady], 60, 62)).toBeNull();
	});
});

it('counts the runs since the last new best circuit', () => {
	const circuits = [1, 5, 5, 4, 6, 6].map((circuit) => run({ circuit }));
	expect(longestDrought({ runs: circuits })).toBe(2);
});

it('averages', () => {
	expect(median([9, 1, 3])).toBe(3);
	expect(median([4, 1, 9, 2])).toBe(3);
	expect(geometricMean([1, 100])).toBeCloseTo(10);
});

it('formats only the players of the study', () => {
	const runs = Array.from({ length: 5 }, (_, index) => run({ run: index + 1, circuit: index }));
	const text = formatStudy([game({ runs, hoursToCircuit: { 60: 12 } })]);
	expect(text).toContain('### idle, median of 1');
	expect(text).not.toContain('### typical');
	expect(text).toMatch(/idle +\| 12\.0 +\| - /);
});
