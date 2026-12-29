import type { Rarity, Role, Slot } from '@cscremental/content';
import { num, type Num } from './num.ts';
import { createRangeState, type RangeState } from './range/state.ts';
import { nextUint32, seedRng, type RngState, type Roll } from './rng.ts';
import type { TourState } from './tours/state.ts';

/**
 * The three lists below repeat those in `content`, because this package imports only its types. A
 * test fails when they differ.
 *
 * The five places in a team. A recruit's role has the same id. `content.seats` has the order in
 * which they open.
 */
export const SEATS = ['entry', 'support', 'rifler', 'sniper', 'leader'] as const satisfies Role[];
export type SeatId = Role;

/** The five places in a loadout, one item each. */
export const SLOTS = ['sidearm', 'primary', 'gloves', 'blade', 'emblem'] as const satisfies Slot[];
export type SlotId = Slot;

/** From most common to rarest. */
export const RARITIES = ['blue', 'purple', 'pink', 'red', 'gold'] as const satisfies Rarity[];

/** A recruit the player can sign. */
export interface RecruitOffer {
	/** Never the name itself. Content may have dropped the alias since, so always handle a miss. */
	readonly aliasId: string;
	readonly favouriteSlot: SlotId;
	readonly traitId: string;
}

export interface Recruit extends RecruitOffer {
	/** Elo-style rating. Decides the rank. */
	readonly caliber: number;
	/** Signing counts as level 1. */
	readonly trainingLevel: number;
}

/** Lost when a new run starts. */
export interface RunState {
	/** Ticks since the run started. */
	readonly tick: number;
	readonly money: Num;
	/** Upgrade id to level. */
	readonly upgradeLevels: Readonly<Record<string, number>>;
	/** Circuit number to the level of the income source which that circuit opened. */
	readonly sourceLevels: Readonly<Record<string, number>>;
	/** Where the team was last placed, which sets the case prices. 1 until then. */
	readonly startCircuit: number;
	/** The circuit being played, from 1. */
	readonly circuit: number;
	/** The tick at which the team arrived in the current circuit. */
	readonly circuitStartTick: number;
	/** Cups won in this run, over all circuits. */
	readonly cupsWon: number;
	/** The entered cup, which is always the next one. Null when none is entered. */
	readonly activeCup: ActiveCup | null;
	/** Cases bought in this run, which set the price of the next one. Free cases don't count. */
	readonly casesBought: number;
	readonly recruits: Readonly<Record<SeatId, Recruit | null>>;
	/** The recruits to choose from for each seat. Empty when there is nothing to choose. */
	readonly offers: Readonly<Record<SeatId, readonly RecruitOffer[]>>;
	readonly player: PlayerPosition;
	/** The Tour cup that is being played, beside the normal one. Null when none is entered. */
	readonly tourCup: ActiveTourCup | null;
	/** Tour cups won in this run. */
	readonly tourCupsWon: number;
	/** Null until the second squad opens. */
	readonly squad: Squad | null;
	readonly maps: MapPlan;
	/** The rival of this run, or null without one. */
	readonly rival: RivalMatch | null;
	/** The seat of the recruit who came from the Academy, or null. */
	readonly graduateSeat: SeatId | null;
}

export interface ActiveTourCup {
	readonly seasonId: string;
	readonly elapsedTicks: number;
}

/** What the second squad does for a whole run: raise team income, or bring extra cases. */
export type SquadJob = 'prizeMoney' | 'scouting';

/** The second squad: the best recruits who weren't signed for the first team. */
export interface Squad {
	readonly recruits: readonly RecruitOffer[];
	readonly job: SquadJob;
}

export interface MapPlan {
	/** Two maps for each coming cup, the next cup first. */
	readonly pairs: readonly (readonly [string, string])[];
	/** Where the current cup is played, or null. */
	readonly chosen: string | null;
}

export interface RivalMatch {
	readonly rivalId: string;
	readonly faced: boolean;
}

export interface ActiveCup {
	/** Counts only the time in which the cup advanced, because some cups wait for the player. */
	readonly elapsedTicks: number;
}

export interface PlayerPosition {
	/** Remembered while the player is out. */
	readonly seat: SeatId;
	readonly isIn: boolean;
}

/** A copy's star rating. New copies start at 1. */
export type Stars = 1 | 2 | 3 | 4 | 5;

/**
 * How the player got a copy. Every way to get an item adds its own kind. Combining isn't one,
 * because the copy that gains the star keeps its id and origin.
 */
export type CopyOrigin =
	| { readonly kind: 'case'; readonly caseId: string }
	/** Chosen in exchange for spare copies. */
	| { readonly kind: 'spares' }
	/** An item of choice from the track of a season. */
	| { readonly kind: 'tour'; readonly seasonId: string }
	/** Won from a rival team. */
	| { readonly kind: 'rival'; readonly rivalId: string };

/** One owned item. Copies of the same item stay separate, because each has its own stars. */
export interface OwnedCopy {
	/** Unique within a save and never reused. */
	readonly id: number;
	readonly itemId: string;
	readonly stars: Stars;
	/** From 0 (perfect) to 1, with six decimals. */
	readonly wear: number;
	readonly origin: CopyOrigin;
	/** A locked copy is never combined or turned into a spare by itself. */
	readonly locked: boolean;
}

export interface EquippedCopy {
	readonly copyId: number;
	/** The Coach leaves a pinned copy in its slot. */
	readonly pinned: boolean;
}

export type Loadout = Readonly<Record<SlotId, EquippedCopy | null>>;

/**
 * Copies that no seat can use. They are only counted, so the inventory stays short. In the order they
 * came in, every `SPARES_PER_ITEM` of them form a group that pays for one item.
 */
export interface SpareCopies {
	readonly count: number;
	/** Of the oldest group, which pays for the next item. 1 when there are none. */
	readonly bestWear: number;
	/** The best wear of each group after it, oldest first. The last group may still be filling up. */
	readonly laterWears: readonly number[];
}

/** Kept across runs. */
export interface PermanentState {
	/** Lives here so that starting a new run can't replay the same rolls. */
	readonly rng: RngState;
	/** Oldest first. */
	readonly inventory: readonly OwnedCopy[];
	readonly nextCopyId: number;
	/** Case id to the number waiting to be opened. */
	readonly unopenedCases: Readonly<Record<string, number>>;
	/** Progress towards the next free case from aiming. 1 is a whole case. */
	readonly rangeCaseProgress: number;
	readonly spares: Readonly<Record<Rarity, SpareCopies>>;
	/** They belong to seats and not to recruits, so each new team takes them over. */
	readonly loadouts: Readonly<Record<SeatId, Loadout>>;
	readonly renown: Num;
	/** Ascension tree node id to level. */
	readonly treeLevels: Readonly<Record<string, number>>;
	/** Finished runs. */
	readonly ascensions: number;
	/** The highest circuit completed in any run, or 0 before the first. */
	readonly bestCircuit: number;
	readonly subOutUnlocked: boolean;
	readonly coachUnlocked: boolean;
	/** Off until the player turns the Coach on. He does nothing whether this is on or off. */
	readonly coachEnabled: boolean;
	/** The alias that is always offered for a seat. */
	readonly starredAliases: Readonly<Record<SeatId, string | null>>;
	/** Alias ids signed in the previous run, which aren't offered again. */
	readonly lastRunAliases: readonly string[];
	/** The latest calendar day seen on the device, such as "2026-12-27". Reveals a clock set back. */
	readonly latestDay: string | null;
	/** Null until Tours open at the first ascension. */
	readonly tours: TourState | null;
	/** The job that the Coach should give the second squad, or null to let him decide. */
	readonly squadJob: SquadJob | null;
	/** Map id to practice points. */
	readonly mapPoints: Readonly<Record<string, number>>;
	/** Who chooses the map for each cup. */
	readonly mapChoice: 'coach' | 'player';
	/** Rival id to wins, which also decide the rival's level and the cosmetics it gave. */
	readonly rivalWins: Readonly<Record<string, number>>;
	/** The slot for items won from rivals, or null to let the Coach decide. */
	readonly rivalSlot: SlotId | null;
	readonly academy: AcademyState;
	readonly invitationals: InvitationalState;
}

/** Prepares one recruit for the next run, so it must survive an ascension. */
export interface AcademyState {
	readonly prospect: Prospect | null;
	/** Alias ids to choose the next prospect from. Saved, so that reloading doesn't change them. */
	readonly offers: readonly string[];
	/** How many have graduated. */
	readonly graduates: number;
	/** Alias ids of the latest ones, oldest first. They have to sit out for a while. */
	readonly lastGraduates: readonly string[];
}

export interface Prospect extends RecruitOffer {
	readonly seat: SeatId;
}

export type Medal = 'bronze' | 'silver' | 'gold';

export interface InvitationalState {
	/** Invitational id to the best medal. */
	readonly medals: Readonly<Record<string, Medal>>;
	/** Attempts that wait to be used. */
	readonly attempts: number;
	/** Invitational id to the last loadouts used for it. */
	readonly loadouts: Readonly<Record<string, InvitationalLoadouts>>;
}

/** Copy ids. A copy may be used up since then, which counts as an empty slot. */
export type InvitationalLoadouts = Readonly<
	Record<SeatId, Readonly<Record<SlotId, number | null>>>
>;

/** Lost when the game closes. Never saved, so nothing here may matter for long. */
export interface SessionState {
	/**
	 * Levels that recruits of this run gained while the game was closed. Contracts leave them out.
	 * Reloading forgets those of earlier absences, and then the next training counts them too.
	 */
	readonly awayLevels?: Readonly<Partial<Record<SeatId, number>>>;
	readonly range: RangeState;
	/** Ticks since the player last did anything, or since the game opened. */
	readonly idleTicks: number;
	/**
	 * True while an automatic ascension waits for the Tour cup. Reloading forgets it, and then the run
	 * ends with the next slow cup instead.
	 */
	readonly ascendsAfterTourCup: boolean;
}

export interface GameState {
	readonly run: RunState;
	readonly permanent: PermanentState;
	readonly session: SessionState;
}

export function createRunState(): RunState {
	return {
		tick: 0,
		money: num(0),
		upgradeLevels: {},
		sourceLevels: {},
		startCircuit: 1,
		circuit: 1,
		circuitStartTick: 0,
		cupsWon: 0,
		activeCup: null,
		casesBought: 0,
		recruits: { entry: null, support: null, rifler: null, sniper: null, leader: null },
		offers: { entry: [], support: [], rifler: [], sniper: [], leader: [] },
		// The leader's seat opens last, so the player is never in the way of a recruit.
		player: { seat: 'leader', isIn: true },
		tourCup: null,
		tourCupsWon: 0,
		squad: null,
		maps: { pairs: [], chosen: null },
		rival: null,
		graduateSeat: null,
	};
}

/** Puts the saved parts of a game together with a fresh session. */
export function openGame(run: RunState, permanent: PermanentState): GameState {
	return {
		run,
		permanent,
		session: {
			range: createRangeState(permanent.rng),
			idleTicks: 0,
			ascendsAfterTourCup: false,
		},
	};
}

export function createGameState(seed: string): GameState {
	const emptyLoadout = { sidearm: null, primary: null, gloves: null, blade: null, emblem: null };
	const noSpares = { count: 0, bestWear: 1, laterWears: [] };
	return openGame(createRunState(), {
		rng: seedRng(seed),
		inventory: [],
		nextCopyId: 1,
		unopenedCases: {},
		rangeCaseProgress: 0,
		spares: {
			blue: noSpares,
			purple: noSpares,
			pink: noSpares,
			red: noSpares,
			gold: noSpares,
		},
		loadouts: {
			entry: emptyLoadout,
			support: emptyLoadout,
			rifler: emptyLoadout,
			sniper: emptyLoadout,
			leader: emptyLoadout,
		},
		renown: num(0),
		treeLevels: {},
		ascensions: 0,
		bestCircuit: 0,
		subOutUnlocked: false,
		coachUnlocked: false,
		coachEnabled: false,
		starredAliases: { entry: null, support: null, rifler: null, sniper: null, leader: null },
		lastRunAliases: [],
		latestDay: null,
		tours: null,
		squadJob: null,
		mapPoints: {},
		mapChoice: 'coach',
		rivalWins: {},
		rivalSlot: null,
		academy: { prospect: null, offers: [], graduates: 0, lastGraduates: [] },
		invitationals: { medals: {}, attempts: 0, loadouts: {} },
	});
}

/** Every wear is equally likely. */
export function rollWear(rng: RngState): Roll<number> {
	const roll = nextUint32(rng);
	return { value: Math.floor((roll.value / 2 ** 32) * 1e6) / 1e6, rng: roll.rng };
}

/** A new 1-star copy of an item, with its wear rolled. */
export function rollCopy(
	rng: RngState,
	{ id, itemId, origin }: Pick<OwnedCopy, 'id' | 'itemId' | 'origin'>,
): Roll<OwnedCopy> {
	const wear = rollWear(rng);
	return {
		value: { id, itemId, stars: 1, wear: wear.value, origin, locked: false },
		rng: wear.rng,
	};
}

/** Adds one copy. To add many, roll them first, because each call copies the whole inventory. */
export function addCopy(
	permanent: PermanentState,
	itemId: string,
	origin: CopyOrigin,
): PermanentState {
	const copy = rollCopy(permanent.rng, { id: permanent.nextCopyId, itemId, origin });
	return {
		...permanent,
		rng: copy.rng,
		inventory: [...permanent.inventory, copy.value],
		nextCopyId: permanent.nextCopyId + 1,
	};
}

/** Reads a count from an id-keyed record. An id such as "constructor" must not hit the prototype. */
export function countOf(record: Readonly<Record<string, number>>, id: string): number {
	return Object.hasOwn(record, id) ? (record[id] ?? 0) : 0;
}
