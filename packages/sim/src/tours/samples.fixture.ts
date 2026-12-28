import { samples } from '../samples.fixture.ts';
import type { GameState, PermanentState, RunState } from '../state.ts';
import type { TourState } from './state.ts';

export { tourContent } from './tours.fixture.ts';

const { lateGame } = samples;

const tours: TourState = {
	rng: [1, 2, 3, 4],
	contracts: [
		{ contractId: 'headshots', progress: 0 },
		{ contractId: 'two-cups', progress: 0 },
		{ contractId: 'income-300', progress: 0 },
	],
	swapUsed: false,
	seasons: {},
	offSeason: { marks: 0, weekly: null },
	itemChoices: [],
	looks: {},
};

function build(
	latestDay: string,
	change: Partial<TourState> = {},
	permanent: Partial<PermanentState> = {},
	run: Partial<RunState> = {},
): GameState {
	return {
		...lateGame,
		run: { ...lateGame.run, ...run },
		permanent: {
			...lateGame.permanent,
			...permanent,
			latestDay,
			tours: { ...tours, ...change },
		},
	};
}

const firstChoice = { seasonId: 'harbor', rarity: 'pink' } as const;
const { inventory, unopenedCases, nextCopyId } = lateGame.permanent;
const chosen = {
	id: nextCopyId,
	itemId: 'harbor-gloves',
	stars: 1,
	wear: 0.1234,
	origin: { kind: 'tour', seasonId: 'harbor' },
	locked: false,
} as const;

/** Moments of Tours. They need `tourContent`, because the other sample content has no season. */
export const tourSamples = {
	/** The first day of the first season, with nothing done yet. */
	tourStart: build('2027-01-11'),

	/** Day 17: six contracts wait, today's swap is used, and an item waits to be chosen. */
	tourItemChoice: build(
		'2027-01-27',
		{
			contracts: [
				{ contractId: 'headshots', progress: 31 },
				{ contractId: 'five-cups', progress: 4 },
				{ contractId: 'income-600', progress: 412.35 },
				{ contractId: 'level-30', progress: 12 },
				{ contractId: 'harbor-cups', progress: 0 },
				{ contractId: 'blue-cup', progress: 0 },
			],
			swapUsed: true,
			seasons: {
				harbor: { marks: 32, finishedWeeklies: ['harbor-week-1'], weeklyProgress: 0 },
			},
			itemChoices: [firstChoice],
		},
		{ unopenedCases: { ...unopenedCases, 'harbor-box': 4 } },
	),

	/** A Tour cup is halfway, so ascending by hand would need a warning. */
	tourCupRunning: build(
		'2027-01-13',
		{
			contracts: [
				{ contractId: 'two-cups', progress: 1 },
				{ contractId: 'harbor-cups', progress: 2 },
				{ contractId: 'streak', progress: 14 },
			],
		},
		{},
		{ tourCup: { seasonId: 'harbor', elapsedTicks: 900 }, tourCupsWon: 1 },
	),

	/** Ten seconds before a Tour cup finishes, on the day after its season ended. */
	tourCupAfterSeason: build(
		'2027-02-22',
		{
			contracts: [
				{ contractId: 'harbor-cups', progress: 2 },
				{ contractId: 'income-300', progress: 0 },
			],
			seasons: {
				harbor: {
					marks: 84,
					finishedWeeklies: [1, 2, 3, 4, 5].map((week) => `harbor-week-${week}`),
					weeklyProgress: 0,
				},
			},
			offSeason: { marks: 0, weekly: { contractId: 'any-week', progress: 0 } },
		},
		{},
		{ tourCup: { seasonId: 'harbor', elapsedTicks: 1700 } },
	),

	/** The last day of the season: all contracts are done, the track is finished and two looks are used. */
	tourFinished: build('2027-02-21', {
		contracts: [],
		looks: { badgeFrame: 'harbor-signature-badgeframe', hitEffect: 'harbor-look-7' },
		seasons: {
			harbor: {
				marks: 97,
				finishedWeeklies: [1, 2, 3, 4, 5, 6].map((week) => `harbor-week-${week}`),
				weeklyProgress: 0,
			},
		},
	}),

	/** Between two seasons. The next one has a date, and an item from the last one is owned. */
	tourOffSeason: build(
		'2027-02-24',
		{
			seasons: {
				harbor: {
					marks: 64,
					finishedWeeklies: ['harbor-week-1', 'harbor-week-2'],
					weeklyProgress: 0,
				},
			},
			offSeason: { marks: 4, weekly: { contractId: 'any-week', progress: 13 } },
		},
		{ inventory: [...inventory, chosen], nextCopyId: nextCopyId + 1 },
	),
} satisfies Record<string, GameState>;
