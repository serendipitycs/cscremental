import { describe, expect, it } from 'vitest';
import { laterDay } from '../away/calendar.ts';
import { seedRng } from '../rng.ts';
import { SLOTS, type OwnedCopy, type SlotId } from '../state.ts';
import { enterDay, openTours, swapContract } from './days.ts';
import { TOURS } from './numbers.ts';
import { openWeekly, recordFact } from './progress.ts';
import { nextSeason, openedWeeklies, seasonDaysLeft, seasonOn } from './schedule.ts';
import type { TourState } from './state.ts';
import { tourContent } from './tours.fixture.ts';

const HOUR = 60 * 60 * 1000;
/** A Wednesday before the first season. */
const FIRST_DAY = '2027-01-06';

const owned = (itemId: string): OwnedCopy => ({
	id: 1,
	itemId,
	stars: 1,
	wear: 0.5,
	origin: { kind: 'case', caseId: 'harbor-box' },
	locked: false,
});

/** Tours together with the latest day seen, which the save already has. */
interface Game {
	readonly tours: TourState;
	readonly latestDay: string;
}

const open = (day: string, seed = 'seed', inventory: readonly OwnedCopy[] = []): Game => ({
	tours: openTours(tourContent, { rng: seedRng(seed), day, inventory, openSlots: SLOTS }),
	latestDay: day,
});
const enter = (
	{ tours, latestDay }: Game,
	today: string,
	inventory: readonly OwnedCopy[] = [],
	openSlots: readonly SlotId[] = SLOTS,
): Game => ({
	tours: enterDay(tours, tourContent, { latestDay, today, inventory, openSlots }),
	latestDay: laterDay(latestDay, today),
});
const withoutContracts = ({ tours, latestDay }: Game): Game => ({
	tours: { ...tours, contracts: [] },
	latestDay,
});
const idsOf = ({ tours }: Game) => tours.contracts.map(({ contractId }) => contractId);
const countAiming = (ids: readonly string[]) =>
	ids.filter((id) => tourContent.contracts.get(id)!.type === 'range').length;
const SEEDS = Array.from({ length: 200 }, (_, index) => `seed ${index}`);

/** The date on a device in that time zone. */
const dayIn = (timeZone: string, instant: string | number) =>
	new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date(instant));

describe('daily contracts', () => {
	it('deals three different ones on the first day, and the same ones for the same save', () => {
		const first = idsOf(open(FIRST_DAY));
		expect(new Set(first).size).toBe(3);
		expect(idsOf(open(FIRST_DAY))).toEqual(first);
		expect(new Set(SEEDS.map((seed) => idsOf(open(FIRST_DAY, seed)).join())).size).toBeGreaterThan(
			50,
		);
	});

	it('never deals one twice, and at most one a day that needs aiming', () => {
		let mostAiming = 0;
		for (const seed of SEEDS) {
			const first = open(FIRST_DAY, seed);
			const ids = idsOf(enter(first, '2027-01-07'));
			expect(ids.slice(0, 3)).toEqual(idsOf(first));
			expect(new Set(ids).size).toBe(6);
			for (const day of [ids.slice(0, 3), ids.slice(3)]) {
				mostAiming = Math.max(mostAiming, countAiming(day));
			}
		}
		expect(mostAiming).toBe(TOURS.aimingPerDay);
	});

	it.each([
		['the same day', FIRST_DAY, 3],
		['the next day', '2027-01-07', 6],
		['a week later', '2027-01-13', 6],
		['ten years later', '2037-01-06', 6],
	])('lets at most six wait: %s', (_, today, count) => {
		expect(idsOf(enter(open(FIRST_DAY), today))).toHaveLength(count);
	});

	it('gives up to six after missed days when none were waiting', () => {
		const done = withoutContracts(open(FIRST_DAY));
		expect(idsOf(enter(done, '2027-01-07'))).toHaveLength(3);
		expect(idsOf(enter(done, '2027-01-08'))).toHaveLength(6);
		expect(idsOf(enter(done, '2027-01-20'))).toHaveLength(6);
	});

	it('deals only what fits', () => {
		const { tours, latestDay } = enter(open(FIRST_DAY), '2027-01-07');
		const five = { tours: { ...tours, contracts: tours.contracts.slice(1) }, latestDay };
		expect(idsOf(enter(five, '2027-01-08'))).toHaveLength(6);
		expect(idsOf(enter(five, '2027-01-08')).slice(0, 5)).toEqual(idsOf(five));
	});

	it('replaces one that content no longer has', () => {
		const { tours } = open(FIRST_DAY);
		const old = { contractId: 'removed', progress: 1 };
		const game = {
			tours: { ...tours, contracts: [old, ...tours.contracts.slice(1)] },
			latestDay: FIRST_DAY,
		};
		const ids = idsOf(enter(game, FIRST_DAY));
		expect(ids).toHaveLength(3);
		expect(ids).not.toContain('removed');
	});
});

describe('a contract for an item from the Tour', () => {
	it('only comes up with one that fits an open slot', () => {
		const comesUp = (inventory: readonly OwnedCopy[], openSlots: readonly SlotId[]) =>
			SEEDS.some((seed) => {
				const start = withoutContracts(open('2027-01-20', seed));
				return idsOf(enter(start, '2027-01-22', inventory, openSlots)).includes('tour-cup-item');
			});
		const blade = [owned('harbor-blade')];
		expect(comesUp(blade, ['sidearm', 'blade'])).toBe(true);
		expect(comesUp(blade, ['sidearm', 'primary'])).toBe(false);
		expect(comesUp([...blade, owned('harbor-sidearm')], ['sidearm'])).toBe(true);
		expect(comesUp([owned('summit-sidearm')], ['sidearm'])).toBe(false);
	});
});

describe('a Tour cup that still runs after its season', () => {
	const cupSeason = tourContent.seasons.get('harbor')!;
	const contracts = ['harbor-cups', 'two-cups'].map((contractId) => ({ contractId, progress: 1 }));
	const lastDay = '2027-02-21';
	const nextDay = (season: typeof cupSeason | null) =>
		enterDay({ ...open(lastDay).tours, contracts }, tourContent, {
			latestDay: lastDay,
			today: '2027-02-22',
			inventory: [],
			openSlots: SLOTS,
			cupSeason: season,
		}).contracts;

	it('keeps the contracts that it could finish', () => {
		expect(nextDay(cupSeason).slice(0, 2)).toEqual(contracts);
		expect(nextDay(null).slice(0, 2)).not.toContainEqual(contracts[0]);
	});

	it('brings no new ones of the old season', () => {
		const added = nextDay(cupSeason).slice(2);
		expect(added).toHaveLength(3);
		for (const { contractId } of added) {
			expect(tourContent.contracts.get(contractId)!.seasonId).toBeUndefined();
		}
	});
});

describe('swapping', () => {
	const swap = ({ tours, latestDay }: Game, contractId: string) =>
		swapContract(tours, tourContent, {
			contractId,
			day: latestDay,
			inventory: [],
			openSlots: SLOTS,
		});

	it('puts a new one that needs no aiming in the same place, once a day', () => {
		for (const seed of SEEDS) {
			const game = open(FIRST_DAY, seed);
			const [first, second, third] = idsOf(game);
			const tours = swap(game, second!);
			if (typeof tours === 'string') throw new Error(tours);
			const swapped = { ...game, tours };
			const [a, b, c] = idsOf(swapped);
			expect([a, c]).toEqual([first, third]);
			expect([first, second, third]).not.toContain(b);
			expect(countAiming([b!])).toBe(0);
			expect(swap(swapped, first!)).toBe('unavailable');
			expect(swap(enter(swapped, FIRST_DAY), first!)).toBe('unavailable');
			expect(swap(enter(swapped, '2027-01-07'), first!)).toBeTypeOf('object');
		}
	});

	it('refuses one that is not waiting', () => {
		expect(swap(open(FIRST_DAY), 'ghost')).toBe('unknown-id');
	});
});

describe('a changed clock', () => {
	const done = withoutContracts(open('2027-01-20'));

	it('brings nothing when set back by a day, until a really new day', () => {
		const back = enter(done, '2027-01-19');
		expect(back).toEqual(done);
		expect(enter(back, '2027-01-20')).toEqual(done);
		expect(idsOf(enter(back, '2027-01-21'))).toHaveLength(3);
	});

	it('starts again from today when set back further, with new contracts from tomorrow', () => {
		const back = enter(done, '2027-01-15');
		expect(back).toEqual({ ...done, latestDay: '2027-01-15' });
		expect(enter(back, '2027-01-15')).toEqual(back);
		expect(idsOf(enter(back, '2027-01-16'))).toHaveLength(3);
	});

	it('keeps the swap used after setting the clock back', () => {
		const used = { ...done, tours: { ...done.tours, swapUsed: true } };
		expect(enter(used, '2027-01-19').tours.swapUsed).toBe(true);
		expect(enter(used, '2027-01-15').tours.swapUsed).toBe(true);
		expect(enter(used, '2027-01-21').tours.swapUsed).toBe(false);
	});

	it('gives no more than six when set years ahead, and locks nobody out afterwards', () => {
		const ahead = enter(done, '2031-01-01');
		expect(idsOf(ahead)).toHaveLength(6);
		const back = withoutContracts(enter(ahead, '2027-01-20'));
		expect(idsOf(back)).toEqual([]);
		expect(idsOf(enter(back, '2027-01-21'))).toHaveLength(3);
	});

	it('keeps the progress of a season that seemed to end, and opens it again', () => {
		const harbor = { marks: 40, finishedWeeklies: ['harbor-week-1'], weeklyProgress: 0 };
		const playing = { ...done, tours: { ...done.tours, seasons: { harbor } } };
		const ahead = enter(playing, '2027-02-25');
		expect(openWeekly(ahead.tours, tourContent, ahead.latestDay)?.contractId).toBe('any-week');
		const back = enter(ahead, '2027-01-20');
		expect(back.tours.seasons).toEqual({ harbor });
		expect(openWeekly(back.tours, tourContent, back.latestDay)?.contractId).toBe('harbor-week-2');
	});

	it('keeps the progress between seasons when a season seemed to start', () => {
		const weekly = { contractId: 'any-week', progress: 19 };
		const start = open('2027-02-23');
		const between = { ...start, tours: { ...start.tours, offSeason: { marks: 5, weekly } } };

		const ahead = enter(between, '2027-03-02');
		const { tours, finished } = recordFact(ahead.tours, tourContent, ahead.latestDay, {
			kind: 'tourCupWon',
			seasonId: 'summit',
			itemIds: [],
		});
		expect(finished).toEqual(['summit-week-1']);
		const back = enter({ ...ahead, tours }, '2027-02-23');
		expect(back.tours.offSeason).toEqual({ marks: 5, weekly });
		expect(openWeekly(back.tours, tourContent, back.latestDay)).toEqual(weekly);
	});

	it('brings no second weekly contract when a season only seemed to start', () => {
		const start = open('2027-02-23');
		const done = { ...start, tours: { ...start.tours, offSeason: { marks: 5, weekly: null } } };
		const back = enter(enter(done, '2027-03-02'), '2027-02-23');
		expect(back.tours.offSeason).toEqual({ marks: 5, weekly: null });
	});
});

describe('time zones', () => {
	it.each([
		['America/Chicago', '2027-03-01T06:00:00Z'],
		['Europe/Berlin', '2027-02-28T23:00:00Z'],
		['Australia/Lord_Howe', '2027-02-28T13:00:00Z'],
		['Asia/Kolkata', '2027-02-28T18:30:00Z'],
	])('starts and ends a season at midnight in %s, across daylight saving', (zone, start) => {
		// Each of the first two moves its clock by an hour during this season, and the third by half one.
		const half = HOUR / 2;
		const begin = Date.parse(start);
		expect(seasonOn(tourContent, dayIn(zone, begin - 1))).toBeNull();
		expect(seasonOn(tourContent, dayIn(zone, begin))?.id).toBe('summit');

		let game = withoutContracts(open(dayIn(zone, begin - 1)));
		let dealt = 0;
		const days = new Set<string>();
		for (let now = begin; now < begin + 43 * 24 * HOUR; now += half) {
			const today = dayIn(zone, now);
			if (!seasonOn(tourContent, today)) break;
			days.add(today);
			game = enter(game, today);
			dealt += game.tours.contracts.length;
			game = withoutContracts(game);
		}
		expect(days.size).toBe(42);
		expect(dealt).toBe(42 * TOURS.contractsPerDay);
		expect([...days].at(-1)).toBe('2027-04-11');
	});

	it('repeats no day after a flight to an earlier date', () => {
		const takeoff = '2027-01-20T03:00:00Z';
		expect(dayIn('Asia/Tokyo', takeoff)).toBe('2027-01-20');
		const tokyo = withoutContracts(open(dayIn('Asia/Tokyo', takeoff)));
		const landed = enter(tokyo, dayIn('Pacific/Honolulu', '2027-01-20T09:00:00Z'));
		expect(landed).toEqual(tokyo);
		const midnight = enter(landed, dayIn('Pacific/Honolulu', '2027-01-20T10:00:00Z'));
		expect(midnight).toEqual(tokyo);
		const next = enter(midnight, dayIn('Pacific/Honolulu', '2027-01-21T10:00:00Z'));
		expect(idsOf(next)).toHaveLength(3);
	});

	it('brings the next day early after a flight to a later date', () => {
		const honolulu = withoutContracts(open(dayIn('Pacific/Honolulu', '2027-01-20T12:00:00Z')));
		const tokyo = enter(honolulu, dayIn('Asia/Tokyo', '2027-01-20T20:00:00Z'));
		expect(tokyo.latestDay).toBe('2027-01-21');
		expect(idsOf(tokyo)).toHaveLength(3);
	});

	it('goes on from tomorrow when two places are two dates apart', () => {
		const instant = '2027-01-20T10:30:00Z';
		const kiritimati = withoutContracts(open(dayIn('Pacific/Kiritimati', instant)));
		const pagoPago = enter(kiritimati, dayIn('Pacific/Pago_Pago', instant));
		expect([kiritimati.latestDay, pagoPago.latestDay]).toEqual(['2027-01-21', '2027-01-19']);
		expect(idsOf(pagoPago)).toEqual([]);
		expect(idsOf(enter(pagoPago, '2027-01-20'))).toHaveLength(3);
	});
});

describe('the schedule', () => {
	it('knows the season, the days left and the next one', () => {
		const harbor = tourContent.seasons.get('harbor')!;
		const on = (day: string) => seasonOn(tourContent, day)?.id ?? null;
		expect(['2027-01-10', '2027-01-11', '2027-02-21', '2027-02-22'].map(on)).toEqual([
			null,
			'harbor',
			'harbor',
			null,
		]);
		expect(seasonDaysLeft(harbor, '2027-01-11')).toBe(42);
		expect(seasonDaysLeft(harbor, '2027-02-21')).toBe(1);
		expect(nextSeason(tourContent, '2027-01-10')?.id).toBe('harbor');
		expect(nextSeason(tourContent, '2027-01-11')?.id).toBe('summit');
		expect(nextSeason(tourContent, '2027-03-01')).toBeNull();
	});

	it('opens a weekly contract every seven days and keeps the earlier ones', () => {
		const harbor = tourContent.seasons.get('harbor')!;
		const count = (day: string) => openedWeeklies(harbor, day).length;
		expect(['2027-01-11', '2027-01-17', '2027-01-18', '2027-02-21'].map(count)).toEqual([
			1, 1, 2, 6,
		]);
	});
});

describe('a season that starts or ends while the game is closed', () => {
	const item = [owned('harbor-sidearm')];

	it('replaces contracts that need it, and keeps the others with their progress', () => {
		const { tours } = open('2027-02-20', 'seed', item);
		const contracts = [
			{ contractId: 'five-cups', progress: 4 },
			{ contractId: 'harbor-cups', progress: 2 },
			{ contractId: 'tour-cup-item', progress: 0 },
		];
		const playing = { tours: { ...tours, contracts }, latestDay: '2027-02-20' };
		expect(enter(playing, '2027-02-20', item)).toEqual(playing);

		const { contracts: after } = enter(playing, '2027-02-24', item).tours;
		expect(after).toHaveLength(6);
		expect(after[0]).toEqual(contracts[0]);
		const ids = after.map(({ contractId }) => contractId);
		expect(ids).not.toContain('harbor-cups');
		expect(ids).not.toContain('tour-cup-item');
		expect(countAiming(ids.slice(1, 3))).toBe(0);
	});

	it('gives the Marks of a contract finished afterwards to the off-season', () => {
		const { tours } = open('2027-02-21');
		const harbor = { marks: 89, finishedWeeklies: [], weeklyProgress: 0 };
		const contracts = [{ contractId: 'five-cups', progress: 4 }];
		const playing = {
			tours: { ...tours, contracts, seasons: { harbor } },
			latestDay: '2027-02-21',
		};
		const cupWon = { kind: 'cupWon', itemIds: [] } as const;

		const inTime = recordFact(playing.tours, tourContent, playing.latestDay, cupWon);
		expect(inTime.tours.seasons.harbor?.marks).toBe(90);

		const late = enter(playing, '2027-02-22');
		const result = recordFact(late.tours, tourContent, late.latestDay, cupWon);
		expect(result.finished).toContain('five-cups');
		expect(result.tours.seasons).toEqual({ harbor });
		expect(result.tours.offSeason.marks).toBe(result.finished.length);
	});

	it('goes straight into the next season, and keeps the leftover Marks for after it', () => {
		const between = open('2027-02-24');
		const offSeason = { ...between.tours.offSeason, marks: 5 };
		expect(offSeason.weekly).toEqual({ contractId: 'any-week', progress: 0 });
		const { tours, latestDay } = enter(
			{ ...between, tours: { ...between.tours, offSeason } },
			'2027-03-09',
		);
		expect(tours.seasons).toEqual({});
		expect(openWeekly(tours, tourContent, latestDay)?.contractId).toBe('summit-week-1');
		expect(enter({ tours, latestDay }, '2027-04-12').tours.offSeason).toEqual(offSeason);
	});

	it('skips a whole season that was missed', () => {
		const { tours, latestDay } = enter(open(FIRST_DAY), '2027-02-23');
		expect(tours.seasons).toEqual({});
		expect(openWeekly(tours, tourContent, latestDay)?.contractId).toBe('any-week');
	});

	it('deals contracts for items of the season only to those who own one', () => {
		const dealt = (inventory: readonly OwnedCopy[], day: string) =>
			new Set(SEEDS.flatMap((seed) => idsOf(open(day, seed, inventory))));
		expect(dealt(item, '2027-01-20')).toContain('tour-cup-item');
		expect(dealt([], '2027-01-20')).not.toContain('tour-cup-item');
		expect(dealt(item, '2027-03-01')).not.toContain('tour-cup-item');
		expect(dealt(item, '2027-02-24')).not.toContain('tour-cup-item');
		expect(dealt([], '2027-01-20')).toContain('harbor-cups');
		expect(dealt([], '2027-01-20')).not.toContain('summit-cups');
	});
});

describe('the weekly contract between seasons', () => {
	const weeklyOf = ({ tours }: Game) => tours.offSeason.weekly;
	const finished = (game: Game): Game => ({
		...game,
		tours: { ...game.tours, offSeason: { ...game.tours.offSeason, weekly: null } },
	});

	it('comes back on Monday, and an unfinished one stays', () => {
		const start = open('2027-04-14');
		expect(weeklyOf(start)).toEqual({ contractId: 'any-week', progress: 0 });
		const done = finished(start);
		expect(weeklyOf(enter(done, '2027-04-18'))).toBeNull();
		expect(weeklyOf(enter(done, '2027-04-19'))).not.toBeNull();

		const weekly = { contractId: 'any-week', progress: 7 };
		const begun = { ...start, tours: { ...start.tours, offSeason: { marks: 2, weekly } } };
		expect(enter(begun, '2027-04-19').tours.offSeason).toEqual({ marks: 2, weekly });
	});

	it('does not come back when the clock is set back over a Monday', () => {
		const done = finished(open('2027-04-20'));
		const back = enter(done, '2027-04-16');
		expect(weeklyOf(back)).toBeNull();
		expect(weeklyOf(enter(back, '2027-04-17'))).toBeNull();
	});
});
