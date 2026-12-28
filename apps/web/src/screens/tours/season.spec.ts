import { tourContent, tourSamples } from '@cscremental/sim/tour-samples';
import { describe, expect, it } from 'vitest';
import {
	collectedItems,
	dateText,
	daysUntilNextWeekly,
	daysUntilStart,
	lastDay,
	lastSeason,
	nextTier,
} from './season.ts';

const harbor = tourContent.seasons.get('harbor')!;
const summit = tourContent.seasons.get('summit')!;

describe('nextTier', () => {
	it('counts Marks since the last tier', () => {
		expect(nextTier(harbor, 0)).toMatchObject({ tier: { number: 1 }, marks: 0, marksNeeded: 3 });
		expect(nextTier(harbor, 32)).toMatchObject({ tier: { number: 11 }, marks: 2 });
		expect(nextTier(harbor, 89)).toMatchObject({ tier: { number: 30 }, marks: 2 });
	});

	it('counts towards another case once the track is finished', () => {
		expect(nextTier(harbor, 90)).toEqual({ tier: null, marks: 0, marksNeeded: 6 });
		expect(nextTier(harbor, 97)).toEqual({ tier: null, marks: 1, marksNeeded: 6 });
	});
});

describe('dates', () => {
	it('say when the next weekly contract opens', () => {
		const days = ['2027-01-11', '2027-01-17', '2027-01-18', '2027-02-14', '2027-02-15'];
		expect(days.map((day) => daysUntilNextWeekly(harbor, day))).toEqual([7, 1, 7, 1, null]);
	});

	it('say when a season ends and the next one starts', () => {
		expect(dateText(lastDay(harbor, '2027-01-11'))).toBe('February 21');
		expect(lastDay(harbor, '2027-02-21')).toBe('2027-02-21');
		expect(daysUntilStart(summit, '2027-02-24')).toBe(5);
	});
});

describe('lastSeason', () => {
	const { tours } = tourSamples.tourOffSeason.permanent;

	it('is the latest one that is over and was played', () => {
		expect(lastSeason(tours!, tourContent, '2027-02-24')).toBe(harbor);
		expect(lastSeason(tours!, tourContent, '2027-05-01')).toBe(harbor);
	});

	it('is null for a player who joined between seasons, or before the first', () => {
		expect(lastSeason({ ...tours!, seasons: {} }, tourContent, '2027-02-24')).toBeNull();
		expect(lastSeason(tours!, tourContent, '2027-01-01')).toBeNull();
	});
});

it('collects the items of one season, with the best stars', () => {
	const { inventory } = tourSamples.tourOffSeason.permanent;
	const gloves = inventory.at(-1)!;
	const more = [
		...inventory,
		{ ...gloves, id: 9001, stars: 3 as const },
		{ ...gloves, id: 9002, itemId: 'harbor-sidearm' },
		{ ...gloves, id: 9003, itemId: 'summit-gloves' },
	];
	expect(
		collectedItems(more, tourContent, 'harbor').map(({ item, count, stars }) => [
			item.id,
			count,
			stars,
		]),
	).toEqual([
		['harbor-sidearm', 1, 1],
		['harbor-gloves', 2, 3],
	]);
});
