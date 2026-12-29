import type { Content } from '@cscremental/content';
import { MemoryStorage } from '@cscremental/save';
import {
	nextCup,
	runningTourCup,
	seasonProgress,
	TICKS_PER_SECOND,
	type GameEvent,
	type GameState,
	type TourState,
} from '@cscremental/sim';
import { tourContent, tourSamples } from '@cscremental/sim/tour-samples';
import { describe, expect, it } from 'vitest';
import { FastForward } from './fast-forward.ts';
import { GameSession } from './session.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;
/** The first moment of a day in 2027. */
const dayStart = (month: number, date: number) => new Date(2027, month - 1, date).getTime();

/** The second season starts the day after the first one ends. */
const summit = { ...tourContent.seasons.get('summit')!, startsOn: '2027-02-22' };
const backToBack: Content = {
	...tourContent,
	seasons: new Map([...tourContent.seasons, ['summit', summit]]),
};

const waiting = (contracts: Record<string, number>): TourState['contracts'] =>
	Object.entries(contracts).map(([contractId, progress]) => ({ contractId, progress }));

interface Game {
	readonly latestDay: string;
	readonly tours: Partial<TourState>;
	/** Seconds until the running cup is won. */
	readonly cupEndsIn?: number;
	/** Seconds until the running Tour cup is won. There is none without this. */
	readonly tourCupEndsIn?: number;
}

/** Without the Coach, who would enter further cups. */
function createState({ latestDay, tours, cupEndsIn = 60, tourCupEndsIn }: Game): GameState {
	const { run, permanent } = tourSamples.tourStart;
	const state: GameState = {
		...tourSamples.tourStart,
		permanent: {
			...permanent,
			latestDay,
			coachUnlocked: false,
			tours: { ...permanent.tours!, ...tours },
		},
	};
	const tourCup = { seasonId: 'harbor', elapsedTicks: 0 };
	const { ticks } = nextCup(state, tourContent)!;
	const { ticks: tourTicks } = runningTourCup({ ...state, run: { ...run, tourCup } }, tourContent)!;
	const elapsed = (total: number, endsIn: number) => total - endsIn * TICKS_PER_SECOND;
	return {
		...state,
		run: {
			...run,
			activeCup: { elapsedTicks: elapsed(ticks, cupEndsIn) },
			tourCup:
				tourCupEndsIn === undefined
					? null
					: { ...tourCup, elapsedTicks: elapsed(tourTicks, tourCupEndsIn) },
		},
	};
}

/** Opens a game 50 seconds before midnight. */
async function openBefore(midnight: number, game: Game, content = tourContent) {
	const device = { now: midnight - 50 * SECOND };
	const session = await GameSession.open({
		content,
		storage: new MemoryStorage(),
		now: () => device.now,
		createSeed: () => 'seed',
		startFrom: createState(game),
	});
	const events: GameEvent[] = [];
	session.subscribeToEvents((event) => events.push(event));
	return {
		session,
		events,
		/** Lets the timer of the tab fire once after this time. */
		wakeAfter: (milliseconds: number, passTime?: (played: number) => void) => {
			device.now += milliseconds;
			session.takeRealTime(milliseconds, passTime);
		},
		setClock: (now: number) => {
			device.now = now;
			session.takeRealTime(0);
		},
		tours: () => session.getSnapshot().state.permanent.tours!,
		finished: () =>
			events.flatMap((event) => (event.type === 'contractFinished' ? [event.contractId] : [])),
	};
}

const idsOf = ({ contracts }: TourState) => contracts.map(({ contractId }) => contractId);

/** A normal day, a new week, the end of a season, and two seasons without a day between them. */
const nights: [string, number, Game, Content?][] = [
	[
		'into a normal day',
		dayStart(1, 13),
		{
			latestDay: '2027-01-12',
			tours: { contracts: waiting({ 'two-cups': 1, 'income-300': 20 }) },
			cupEndsIn: 10,
			tourCupEndsIn: 55,
		},
	],
	[
		'into a new week',
		dayStart(1, 18),
		{
			latestDay: '2027-01-17',
			tours: { contracts: waiting({ 'five-cups': 1 }) },
			cupEndsIn: 10,
			tourCupEndsIn: 10,
		},
	],
	[
		'out of a season',
		dayStart(2, 22),
		{
			latestDay: '2027-02-21',
			tours: { contracts: waiting({ 'harbor-cups': 1, 'five-cups': 0 }) },
			cupEndsIn: 10,
			tourCupEndsIn: 20,
		},
	],
	[
		'from one season into the next',
		dayStart(2, 22),
		{
			latestDay: '2027-02-21',
			tours: { contracts: waiting({ 'harbor-cups': 1, 'five-cups': 0 }) },
			cupEndsIn: 10,
			tourCupEndsIn: 55,
		},
		backToBack,
	],
];

describe('midnight in a tab that wakes once a minute', () => {
	it.each(nights)(
		'ends like in a tab that never sleeps: %s',
		async (_, midnight, game, content) => {
			const awake = await openBefore(midnight, game, content);
			for (let step = 0; step < 600; step++) awake.wakeAfter(100);
			const slowed = await openBefore(midnight, game, content);
			slowed.wakeAfter(MINUTE);
			expect(slowed.session.getSnapshot().state).toEqual(awake.session.getSnapshot().state);
			expect(slowed.events).toEqual(awake.events);
		},
	);

	it('counts a cup for the old day, which makes room for a new contract', async () => {
		const contracts = waiting({
			'two-cups': 1,
			headshots: 0,
			streak: 0,
			'level-10': 0,
			'level-30': 0,
			'blue-cup': 0,
		});
		const game = { latestDay: '2027-01-12', tours: { contracts }, cupEndsIn: 10 };
		const { wakeAfter, tours, finished } = await openBefore(dayStart(1, 13), game);
		wakeAfter(MINUTE);
		expect(finished()).toEqual(['two-cups']);
		expect(idsOf(tours())).toHaveLength(6);
	});

	it('counts a Tour cup for the old week, not for the contract that opens on Monday', async () => {
		const harbor = { marks: 5, finishedWeeklies: ['harbor-week-1'], weeklyProgress: 0 };
		const week = { latestDay: '2027-01-17', tours: { contracts: [], seasons: { harbor } } };
		const early = await openBefore(dayStart(1, 18), { ...week, tourCupEndsIn: 10 });
		early.wakeAfter(MINUTE);
		expect(early.finished()).toEqual([]);

		const late = await openBefore(dayStart(1, 18), { ...week, tourCupEndsIn: 55 });
		late.wakeAfter(MINUTE);
		expect(late.finished()).toEqual(['harbor-week-2']);
	});

	it('finishes the weekly contract between seasons in time for the next one', async () => {
		const game = {
			latestDay: '2027-04-18',
			tours: {
				contracts: [],
				offSeason: { marks: 0, weekly: { contractId: 'any-week', progress: 19 } },
			},
			cupEndsIn: 10,
		};
		const { wakeAfter, tours, finished } = await openBefore(dayStart(4, 19), game);
		wakeAfter(MINUTE);
		expect(finished()).toEqual(['any-week']);
		expect(tours().offSeason).toEqual({
			marks: 5,
			weekly: { contractId: 'any-week', progress: 0 },
		});
	});

	describe.each([
		['before a break', tourContent],
		['right before the next season', backToBack],
	])('on the last day of a season, %s', (_, content) => {
		const lastDay = (cupEndsIn: number, tourCupEndsIn?: number): Game => ({
			latestDay: '2027-02-21',
			tours: { contracts: waiting({ 'harbor-cups': tourCupEndsIn === undefined ? 2 : 1 }) },
			cupEndsIn,
			tourCupEndsIn,
		});
		const play = async (game: Game) => {
			const opened = await openBefore(dayStart(2, 22), game, content);
			opened.wakeAfter(MINUTE);
			return opened;
		};

		it('counts a cup that ends in time, and not one that ends too late', async () => {
			const inTime = await play(lastDay(10));
			expect(inTime.finished()).toEqual(['harbor-cups']);
			expect(seasonProgress(inTime.tours(), 'harbor').marks).toBe(1);
			expect(inTime.tours().seasons).not.toHaveProperty('summit');

			const late = await play(lastDay(55));
			expect(late.finished()).toEqual([]);
			expect(idsOf(late.tours())).not.toContain('harbor-cups');
		});

		it('counts a cup and a Tour cup for a contract that needs both', async () => {
			for (const tourCupEndsIn of [20, 55]) {
				const { finished, tours } = await play(lastDay(10, tourCupEndsIn));
				expect(finished()).toContain('harbor-cups');
				expect(seasonProgress(tours(), 'harbor').marks).toBeGreaterThan(0);
			}
		});
	});

	it('brings the new day once, also when the clock is set back and passes midnight again', async () => {
		const midnight = dayStart(1, 13);
		const game = {
			latestDay: '2027-01-12',
			tours: { contracts: waiting({ 'two-cups': 1 }) },
			cupEndsIn: 10,
		};
		const { wakeAfter, setClock, tours, finished } = await openBefore(midnight, game);
		wakeAfter(MINUTE);
		const before = tours();
		expect(before.contracts).toHaveLength(3);
		for (const setBack of [MINUTE, 4 * MINUTE]) {
			setClock(midnight - setBack);
			for (let minute = 0; minute < 5; minute++) wakeAfter(MINUTE);
			expect(idsOf(tours())).toEqual(idsOf(before));
			expect(tours().seasons).toEqual(before.seasons);
			expect(finished()).toEqual(['two-cups']);
		}
	});

	it('plays the time on both sides at the speed of the test controls', async () => {
		const game = { latestDay: '2027-01-12', tours: { contracts: [] } };
		const { session, wakeAfter } = await openBefore(dayStart(1, 13), game);
		const fastForward = new FastForward(session);
		fastForward.setSpeed(3);
		const { tick } = session.getSnapshot().state.run;
		wakeAfter(MINUTE, fastForward.passTime);
		expect(session.getSnapshot().state.run.tick - tick).toBe(3 * 60 * TICKS_PER_SECOND);
	});
});

describe('a sleep over several midnights', () => {
	it('is time away, which brings the new days and counts for no contract', async () => {
		const game = {
			latestDay: '2027-01-12',
			tours: { contracts: waiting({ 'two-cups': 1, 'income-300': 299, 'level-10': 5 }) },
			cupEndsIn: 10,
			tourCupEndsIn: 10,
		};
		const { session, wakeAfter, tours, finished } = await openBefore(dayStart(1, 13), game);
		const { run } = session.getSnapshot().state;
		wakeAfter(3 * DAY);
		const { state, timeAway } = session.getSnapshot();
		expect(state.permanent.latestDay).toBe('2027-01-15');
		expect(timeAway?.awaySeconds).toBe((3 * DAY) / SECOND);
		expect(state.run.money.gt(run.money)).toBe(true);
		expect(state.run).toMatchObject({ activeCup: run.activeCup, tourCup: run.tourCup });
		expect(finished()).toEqual([]);
		expect(tours().contracts).toHaveLength(6);
		expect(tours().contracts.slice(0, 3)).toEqual(game.tours.contracts);

		wakeAfter(MINUTE);
		expect(finished()).toContain('two-cups');
	});

	it('loses a contract of a season that ended in the meantime', async () => {
		const game = {
			latestDay: '2027-02-20',
			tours: { contracts: waiting({ 'harbor-cups': 2 }) },
			cupEndsIn: 10,
		};
		const { wakeAfter, tours, finished } = await openBefore(dayStart(2, 21), game);
		wakeAfter(3 * DAY);
		wakeAfter(MINUTE);
		expect(finished()).toEqual([]);
		expect(idsOf(tours())).not.toContain('harbor-cups');
	});
});
