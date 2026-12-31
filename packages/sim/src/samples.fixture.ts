import { content } from './content.fixture.ts';
import { num } from './num.ts';
import type { Target } from './range/index.ts';
import {
	createGameState,
	SEATS,
	SLOTS,
	type GameState,
	type Loadout,
	type OwnedCopy,
	type PermanentState,
	type Recruit,
	type RecruitOffer,
	type RunState,
	type SeatId,
	type SessionState,
	type SlotId,
	type Stars,
} from './state.ts';

export { content as sampleContent } from './content.fixture.ts';

const fresh = createGameState('sample');

function build(
	run: Partial<RunState>,
	permanent: Partial<PermanentState> = {},
	range: Partial<SessionState['range']> = {},
): GameState {
	return {
		run: { ...fresh.run, ...run },
		permanent: { ...fresh.permanent, ...permanent },
		session: { ...fresh.session, range: { ...fresh.session.range, ...range } },
	};
}

const TRAITS = [...content.traits.keys()];

/** `pick` is from 0 to 5, because the sample content has six aliases per role. */
function offer(seat: SeatId, pick: number): RecruitOffer {
	const seatIndex = SEATS.indexOf(seat);
	return {
		aliasId: `alias-${String(seatIndex * 6 + pick + 1).padStart(3, '0')}`,
		favouriteSlot: SLOTS[(seatIndex + pick) % SLOTS.length]!,
		traitId: TRAITS[(seatIndex + pick) % TRAITS.length]!,
	};
}

const threeOffers = (seat: SeatId) => [offer(seat, 0), offer(seat, 1), offer(seat, 2)];

const recruit = (seat: SeatId, caliber: number, trainingLevel: number): Recruit => ({
	...offer(seat, 3),
	caliber,
	trainingLevel,
});

const team = (caliber: number, levels: readonly [number, number, number, number, number]) =>
	Object.fromEntries(
		SEATS.map((seat, index) => [seat, recruit(seat, caliber, levels[index]!)]),
	) as Record<SeatId, Recruit>;

const target = (id: number, change: Partial<Target> & Pick<Target, 'body'>): Target => ({
	id,
	type: 'standard',
	bodyRadius: 7,
	head: { center: { x: change.body.x, y: change.body.y - 10 }, radius: 3 },
	lane: null,
	speed: 0,
	ageTicks: 5,
	lifeTicks: 20,
	hitsLeft: 1,
	bonus: false,
	partnerId: null,
	partnerHit: null,
	...change,
});

const FIRST_AIM_UPGRADES = {
	'hit-pay': 12,
	'auto-reload': 1,
	'hold-to-fire': 1,
	'extra-targets': 4,
	'forgiving-hitbox': 5,
};

/** Every seat holds a gold, red, pink, purple or blue copy per slot, and three loose stacks remain. */
function collection(): Pick<PermanentState, 'inventory' | 'nextCopyId' | 'loadouts'> {
	const inventory: OwnedCopy[] = [];
	const add = (itemId: string, stars: Stars, wear: number, locked = false) => {
		const id = inventory.length + 1;
		inventory.push({ id, itemId, stars, wear, origin: { kind: 'case', caseId: 'box' }, locked });
		return id;
	};
	const rarities = ['gold', 'red', 'pink', 'purple', 'blue'];
	const loadout = (seatIndex: number) =>
		Object.fromEntries(
			SLOTS.map((slot, slotIndex) => {
				const rarity = rarities[(seatIndex + slotIndex) % rarities.length]!;
				const stars = (((seatIndex + slotIndex) % 5) + 1) as Stars;
				const wear = (seatIndex * 5 + slotIndex + 1) / 32;
				const copyId = add(`${rarity}-${slot}`, stars, wear);
				return [slot, { copyId, pinned: seatIndex === 0 && slot === 'sidearm' }];
			}),
		) as Loadout;
	const loadouts = Object.fromEntries(SEATS.map((seat, index) => [seat, loadout(index)])) as Record<
		SeatId,
		Loadout
	>;

	const loose: readonly [string, SlotId, Stars, readonly number[]][] = [
		['blue', 'sidearm', 1, [0.0123, 0.41, 0.9731]],
		['purple', 'gloves', 2, [0.1731, 0.66]],
		['pink', 'emblem', 1, [0.0731]],
	];
	for (const [rarity, slot, stars, wears] of loose) {
		for (const wear of wears) add(`${rarity}-${slot}`, stars, wear, wear === 0.0731);
	}
	return { inventory, nextCopyId: inventory.length + 1, loadouts };
}

const firstTeamDone = { subOutUnlocked: true, coachUnlocked: true, coachEnabled: true };

const lateGame: Partial<PermanentState> = {
	...firstTeamDone,
	...collection(),
	unopenedCases: { box: 14 },
	rangeCaseProgress: 0.6,
	spares: { ...fresh.permanent.spares, blue: { count: 21, bestWear: 0.0312, laterWears: [] } },
	renown: num('4.2e4'),
	treeLevels: {
		plates: 1,
		pairs: 1,
		'range-cases': 3,
		'auto-ascend': 1,
		income: 6,
		gloves: 1,
		'bulk-opening': 1,
		blade: 1,
	},
	ascensions: 100,
	bestCircuit: 95,
	starredAliases: { ...fresh.permanent.starredAliases, sniper: 'alias-019' },
	lastRunAliases: ['alias-005', 'alias-011', 'alias-017', 'alias-023', 'alias-029'],
	latestDay: '2026-12-27',
};

/** Moments of the game with `sampleContent`, so that a screen can be built before its rules. */
export const samples = {
	/** Nothing has happened yet. */
	start: fresh,

	/** Minute 6: aiming alone, with every aim upgrade and the first seat open. */
	aiming: build(
		{
			tick: 3600,
			money: num(8400),
			upgradeLevels: FIRST_AIM_UPGRADES,
			offers: { ...fresh.run.offers, entry: threeOffers('entry') },
		},
		{},
		{
			targets: [
				target(1, { body: { x: 40, y: 60 } }),
				target(2, { body: { x: 110, y: 45 }, ageTicks: 16 }),
			],
			nextTargetId: 3,
			ammo: 6,
			streak: 12,
			focus: 0.45,
		},
	),

	/** Every target type at once: a plate hit once, a pair and a runner. */
	targetTypes: build(
		{ tick: 9000, money: num('3e6'), upgradeLevels: FIRST_AIM_UPGRADES },
		{ ...firstTeamDone, treeLevels: { plates: 1, pairs: 1, runners: 1 }, ascensions: 4 },
		{
			targets: [
				target(1, {
					type: 'plate',
					body: { x: 25, y: 55 },
					bodyRadius: 12,
					head: null,
					hitsLeft: 2,
					lifeTicks: 40,
				}),
				target(2, { type: 'pair', body: { x: 65, y: 60 }, partnerId: 3 }),
				target(3, { type: 'pair', body: { x: 95, y: 40 }, partnerId: 2 }),
				target(4, { type: 'runner', body: { x: 130, y: 70 }, speed: 40, lifeTicks: 40 }),
				target(5, { body: { x: 140, y: 30 } }),
			],
			nextTargetId: 6,
			streak: 20,
			focus: 1,
		},
	),

	/** Minute 20: two recruits play the Trio Cup, which waits while the player doesn't shoot. */
	twoRecruits: build(
		{
			tick: 12_000,
			money: num('4.1e5'),
			upgradeLevels: { ...FIRST_AIM_UPGRADES, 'hit-pay': 24 },
			cupsWon: 1,
			activeCup: { elapsedTicks: 420 },
			recruits: {
				...fresh.run.recruits,
				entry: recruit('entry', 1050, 25),
				support: recruit('support', 1050, 14),
			},
		},
		{ unopenedCases: { box: 1 } },
	),

	/** Minute 60: the first full team. The player just subbed out. */
	fullTeam: build(
		{
			tick: 36_000,
			money: num('7.5e7'),
			upgradeLevels: { ...FIRST_AIM_UPGRADES, 'hit-pay': 40 },
			cupsWon: 4,
			casesBought: 4,
			recruits: team(1200, [80, 72, 51, 38, 1]),
			player: { seat: 'leader', isIn: false },
		},
		firstTeamDone,
	),

	/** Minute 85: the Championship is won, so the player can ascend for the first time. */
	readyToAscend: build(
		{
			tick: 51_000,
			money: num('3.4e9'),
			upgradeLevels: { ...FIRST_AIM_UPGRADES, 'hit-pay': 46 },
			circuit: 2,
			circuitStartTick: 50_400,
			cupsWon: 6,
			casesBought: 9,
			recruits: team(1360, [110, 102, 88, 76, 55]),
			player: { seat: 'sniper', isIn: true },
		},
		{ ...firstTeamDone, bestCircuit: 1 },
	),

	/** A new run: all five seats are open and nobody is signed, so the team isn't placed yet. */
	newTeam: build(
		{
			offers: {
				entry: threeOffers('entry'),
				support: threeOffers('support'),
				rifler: threeOffers('rifler'),
				sniper: threeOffers('sniper'),
				leader: threeOffers('leader'),
			},
		},
		lateGame,
	),

	/** Best circuit 10: the second squad has just opened, at the start of a later run. */
	secondSquad: build(
		{
			tick: 120,
			money: num('4.2e12'),
			startCircuit: 8,
			circuit: 8,
			cupsWon: 0,
			recruits: team(1100, [12, 11, 10, 9, 8]),
			player: { seat: 'leader', isIn: false },
			squad: {
				recruits: [
					offer('entry', 4),
					offer('support', 4),
					offer('rifler', 4),
					offer('sniper', 4),
					offer('leader', 4),
				],
				job: 'prizeMoney',
			},
		},
		{
			...lateGame,
			ascensions: 3,
			bestCircuit: 10,
			squadJob: null,
		},
	),

	/** Ascension 100: a team of Stars climbs with a large collection and 14 cases to open. */
	lateGame: build(
		{
			tick: 4800,
			money: num('2.7e108'),
			sourceLevels: { '69': 25, '70': 25, '71': 25, '72': 25, '73': 12 },
			startCircuit: 73,
			circuit: 74,
			circuitStartTick: 4300,
			cupsWon: 7,
			activeCup: { elapsedTicks: 300 },
			casesBought: 6,
			recruits: team(1420, [1, 1, 1, 1, 1]),
			player: { seat: 'sniper', isIn: false },
		},
		lateGame,
	),
} satisfies Record<string, GameState>;

export type SampleName = keyof typeof samples;
