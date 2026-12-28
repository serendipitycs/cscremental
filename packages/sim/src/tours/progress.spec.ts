import { buildContent } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { contentFiles } from '../content.fixture.ts';
import { RANGE } from '../range/index.ts';
import { seedRng } from '../rng.ts';
import { enterDay, openTours } from './days.ts';
import { TOURS } from './numbers.ts';
import { openWeekly, recordFact, tiersReached, type ContractFact } from './progress.ts';
import { seasonProgress, type SeasonProgress, type TourState } from './state.ts';
import { tourContent, tourFiles } from './tours.fixture.ts';

const IN_SEASON = '2027-01-20';
const BETWEEN = '2027-02-24';
const harbor = tourContent.seasons.get('harbor')!;

const empty: TourState = {
	...openTours(tourContent, { rng: seedRng('seed'), day: BETWEEN, inventory: [], openSlots: [] }),
	contracts: [],
	offSeason: { marks: 0, weekly: null },
};
const waitingFor = (contractId: string, progress = 0, change: Partial<TourState> = {}) => ({
	...empty,
	...change,
	contracts: [{ contractId, progress }],
});
const inHarbor = (change: Partial<SeasonProgress>) => ({
	seasons: { harbor: { marks: 0, finishedWeeklies: [], weeklyProgress: 0, ...change } },
});
const record = (tours: TourState, fact: ContractFact, day = IN_SEASON) =>
	recordFact(tours, tourContent, day, fact);
const cupWon = (...itemIds: string[]): ContractFact => ({ kind: 'cupWon', itemIds });
const tourCupWon = (seasonId = 'harbor', ...itemIds: string[]): ContractFact => ({
	kind: 'tourCupWon',
	seasonId,
	itemIds,
});

describe('counting', () => {
	it.each<[string, number, ContractFact, number | 'finished']>([
		['headshots', 3, { kind: 'headshot' }, 4],
		['headshots', 39, { kind: 'headshot' }, 'finished'],
		['streak', 12, { kind: 'streak', hits: 7 }, 12],
		['streak', 12, { kind: 'streak', hits: 13 }, 13],
		['streak', 12, { kind: 'streak', hits: 20 }, 'finished'],
		['five-cups', 1, cupWon(), 2],
		['five-cups', 4, cupWon(), 'finished'],
		['five-cups', 1, { kind: 'headshot' }, 1],
		['level-30', 12, { kind: 'recruitTrained', level: 9 }, 12],
		['level-30', 12, { kind: 'recruitTrained', level: 25 }, 25],
		['level-30', 12, { kind: 'recruitTrained', level: 80 }, 'finished'],
		['income-600', 100, { kind: 'incomeEarned', seconds: 0.15 }, 100.15],
		['income-600', 599.9, { kind: 'incomeEarned', seconds: 0.1 }, 'finished'],
		['blue-cup', 0, cupWon('blue-blade', 'harbor-sidearm'), 'finished'],
		['blue-cup', 0, cupWon('blue-blade', 'gold-sidearm'), 0],
		['blue-cup', 0, cupWon('blue-blade', 'removed'), 0],
		['blue-cup', 0, cupWon(), 0],
		['tour-cup-item', 0, cupWon('gold-blade', 'harbor-sidearm'), 'finished'],
		['tour-cup-item', 0, cupWon('gold-blade', 'summit-sidearm'), 0],
	])('%s at %d after %o', (contractId, progress, fact, expected) => {
		const { tours, finished } = record(waitingFor(contractId, progress), fact);
		if (expected === 'finished') {
			expect(finished).toEqual([contractId]);
			expect(tours.contracts).toEqual([]);
		} else {
			expect(finished).toEqual([]);
			expect(tours.contracts[0]?.progress).toBeCloseTo(expected);
		}
	});

	it('returns the same state when nothing changed', () => {
		const tours = waitingFor('streak', 12);
		expect(record(tours, { kind: 'headshot' }).tours).toBe(tours);
		expect(record(tours, { kind: 'streak', hits: 12 }).tours).toBe(tours);
	});

	it('counts one fact towards every contract that it fits', () => {
		const contracts = [
			{ contractId: 'two-cups', progress: 1 },
			{ contractId: 'five-cups', progress: 1 },
		];
		const { tours, finished } = record({ ...empty, contracts }, cupWon());
		expect(finished).toEqual(['two-cups']);
		expect(tours.contracts).toEqual([{ contractId: 'five-cups', progress: 2 }]);
		expect(seasonProgress(tours, 'harbor').marks).toBe(1);
	});

	it('leaves a contract that content no longer has alone', () => {
		const tours = waitingFor('removed', 1);
		expect(record(tours, cupWon())).toEqual({ tours, finished: [], rewards: [] });
	});

	it('allows no streak that the range could never count', () => {
		const withStreak = (target: number) => () =>
			buildContent({
				...contentFiles,
				...tourFiles,
				'contracts/streak.json': {
					...tourContent.contracts.get('streak'),
					goal: { kind: 'streak', target },
				},
			});
		expect(withStreak(RANGE.maxStreak)).not.toThrow();
		expect(withStreak(RANGE.maxStreak + 1)).toThrow(/streak/);
	});
});

describe('weekly contracts of a season', () => {
	const tourCup = tourCupWon();

	it('come one after the other, so missed weeks can be caught up', () => {
		let tours = empty;
		const played: (string | undefined)[] = [];
		for (let win = 0; win < 4; win++) {
			played.push(openWeekly(tours, tourContent, '2027-01-25')?.contractId);
			tours = record(tours, tourCup, '2027-01-25').tours;
		}
		expect(played).toEqual(['harbor-week-1', 'harbor-week-2', 'harbor-week-3', undefined]);
		expect(seasonProgress(tours, 'harbor')).toEqual({
			marks: 3 * TOURS.marksPerWeekly,
			finishedWeeklies: ['harbor-week-1', 'harbor-week-2', 'harbor-week-3'],
			weeklyProgress: 0,
		});
	});

	it('keep their progress until they are finished', () => {
		const content = buildContent({
			...contentFiles,
			...tourFiles,
			'contracts/harbor-week-1.json': {
				...tourContent.contracts.get('harbor-week-1'),
				goal: { kind: 'tourCups', target: 2 },
			},
		});
		const once = recordFact(empty, content, IN_SEASON, tourCup);
		expect(once.finished).toEqual([]);
		expect(openWeekly(once.tours, content, IN_SEASON)).toEqual({
			contractId: 'harbor-week-1',
			progress: 1,
		});
		const twice = recordFact(once.tours, content, IN_SEASON, tourCup);
		expect(twice.finished).toEqual(['harbor-week-1']);
		expect(openWeekly(twice.tours, content, IN_SEASON)?.progress).toBe(0);
	});
});

describe('a Tour cup', () => {
	it('counts like any other cup, also for what the team wears', () => {
		const seasons = inHarbor({ finishedWeeklies: harbor.weeklies });
		const win = tourCupWon('harbor', 'harbor-sidearm');
		expect(record(waitingFor('five-cups', 4, seasons), win).finished).toEqual(['five-cups']);
		expect(record(waitingFor('tour-cup-item', 0, seasons), win).finished).toEqual([
			'tour-cup-item',
		]);
	});
});

describe('a Tour cup that finishes after its season', () => {
	it.each([
		['between seasons', BETWEEN],
		['in the next season', '2027-03-02'],
		['with the clock set back to before it', '2026-12-28'],
	])('counts for its own season: %s', (_, day) => {
		const { tours, finished } = record(waitingFor('two-cups', 1), tourCupWon(), day);
		const isBefore = day < harbor.startsOn;
		expect(finished).toEqual(isBefore ? ['two-cups'] : ['two-cups', 'harbor-week-1']);
		expect(tours.seasons).toEqual(
			inHarbor(isBefore ? { marks: 1 } : { marks: 6, finishedWeeklies: ['harbor-week-1'] }).seasons,
		);
		expect(tours.offSeason).toEqual(empty.offSeason);
	});

	it('leaves contracts of the next season alone, even when it starts the day after', () => {
		const content = buildContent({
			...contentFiles,
			...tourFiles,
			'seasons/summit.json': { ...tourContent.seasons.get('summit'), startsOn: '2027-02-22' },
			'contracts/summit-tour-cup.json': {
				...tourContent.contracts.get('harbor-cups'),
				id: 'summit-tour-cup',
				goal: { kind: 'tourCups', target: 1 },
				seasonId: 'summit',
			},
		});
		const waiting = waitingFor(
			'summit-tour-cup',
			0,
			inHarbor({ finishedWeeklies: harbor.weeklies }),
		);
		const play = (seasonId: string) =>
			recordFact(waiting, content, '2027-02-22', tourCupWon(seasonId));
		expect(play('harbor')).toEqual({ tours: waiting, finished: [], rewards: [] });
		const { tours, finished } = play('summit');
		expect(finished).toContain('summit-tour-cup');
		expect(seasonProgress(tours, 'summit').marks).toBeGreaterThan(0);
	});

	it('is the only cup that still finishes a contract of its season', () => {
		const waiting = waitingFor('harbor-cups', 2, inHarbor({ finishedWeeklies: harbor.weeklies }));
		expect(record(waiting, cupWon(), BETWEEN).finished).toEqual([]);
		expect(record(waiting, tourCupWon(), BETWEEN).finished).toEqual(['harbor-cups']);
	});
});

describe('the track', () => {
	const finishDaily = (marks: number) =>
		record(waitingFor('two-cups', 1, inHarbor({ marks })), cupWon());

	it('pays a tier for every three Marks', () => {
		expect(finishDaily(0).rewards).toEqual([]);
		expect(finishDaily(2).rewards).toEqual([{ kind: 'cosmetic', cosmeticId: 'harbor-look-1' }]);
		expect(finishDaily(3).rewards).toEqual([]);
		expect(finishDaily(5).rewards).toEqual([{ kind: 'cases', caseId: 'harbor-box', count: 1 }]);
		expect(finishDaily(14).rewards).toEqual([{ kind: 'renown', bestRuns: 1 }]);
		expect([0, 2, 3, 89, 90, 500].map((marks) => tiersReached(harbor, marks))).toEqual([
			0, 0, 1, 29, 30, 30,
		]);
	});

	it('pays several tiers at once for a weekly contract', () => {
		const { rewards } = record({ ...empty, ...inHarbor({ marks: 1 }) }, tourCupWon());
		expect(rewards).toEqual([
			{ kind: 'cosmetic', cosmeticId: 'harbor-look-1' },
			{ kind: 'cases', caseId: 'harbor-box', count: 1 },
		]);
	});

	it('keeps an item to choose, also after the season', () => {
		const choice = { seasonId: 'harbor', rarity: 'pink' };
		const { tours, rewards } = finishDaily(29);
		expect(rewards).toEqual([{ kind: 'itemChoice', ...choice }]);
		expect(tours.itemChoices).toEqual([choice]);
		const later = enterDay(tours, tourContent, {
			latestDay: IN_SEASON,
			today: '2027-03-01',
			inventory: [],
			openSlots: [],
		});
		expect(later.itemChoices).toEqual([choice]);
	});

	it('gives a case for every six Marks after the last tier', () => {
		const oneCase = [{ kind: 'cases', caseId: 'harbor-box', count: 1 }];
		expect(finishDaily(89).rewards).toMatchObject([{ kind: 'signatureLook' }]);
		expect(finishDaily(90).rewards).toEqual([]);
		expect(finishDaily(95).rewards).toEqual(oneCase);
		expect(finishDaily(96).rewards).toEqual([]);
		expect(finishDaily(101).rewards).toEqual(oneCase);
	});

	it('gives a normal case for every six Marks between seasons', () => {
		const finish = (marks: number) =>
			record(waitingFor('two-cups', 1, { offSeason: { marks, weekly: null } }), cupWon(), BETWEEN);
		expect(finish(4)).toMatchObject({ rewards: [], tours: { offSeason: { marks: 5 } } });
		expect(finish(5)).toMatchObject({
			rewards: [{ kind: 'cases', caseId: null, count: 1 }],
			tours: { offSeason: { marks: 0 }, seasons: {} },
		});
	});
});

describe('a whole season, compared with the model of the design', () => {
	const START = Date.parse('2027-01-11');
	const dayAt = (index: number) =>
		new Date(START + index * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

	/** Finishes every daily contract that waits and one weekly. */
	const everything: readonly ContractFact[] = [
		{ kind: 'streak', hits: 20 },
		...Array.from({ length: 40 }, () => ({ kind: 'headshot' }) as const),
		{ kind: 'recruitTrained', level: 30 },
		{ kind: 'incomeEarned', seconds: 600 },
		...Array.from({ length: 5 }, () => cupWon('harbor-sidearm')),
		tourCupWon(),
	];

	function play(joinsOn: number, playsOn: (weekday: number) => boolean) {
		let latestDay = dayAt(joinsOn);
		let tours = openTours(tourContent, {
			rng: seedRng('model'),
			day: latestDay,
			inventory: [],
			openSlots: [],
		});
		let finishedOn: number | null = null;
		for (let index = joinsOn; index < 42; index++) {
			if (!playsOn(index % 7)) continue;
			const today = dayAt(index);
			tours = enterDay(tours, tourContent, { latestDay, today, inventory: [], openSlots: [] });
			latestDay = today;
			for (const fact of everything) tours = record(tours, fact, today).tours;
			expect(tours.contracts).toEqual([]);
			const { marks } = seasonProgress(tours, 'harbor');
			if (tiersReached(harbor, marks) === 30) finishedOn ??= index + 1;
		}
		return { marks: seasonProgress(tours, 'harbor').marks, finishedOn };
	}

	it.each([
		['every day', 0, () => true, 156, 24],
		['only on weekends', 0, (weekday: number) => weekday >= 5, 84, null],
		['every day, three weeks late', 21, () => true, 93, 41],
	])('played %s', (_, joinsOn, playsOn, marks, finishedOn) => {
		expect(play(joinsOn, playsOn)).toEqual({ marks, finishedOn });
	});
});
