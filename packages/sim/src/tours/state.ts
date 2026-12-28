import type { Rarity } from '@cscremental/content';
import type { RngState } from '../rng.ts';

export interface WaitingContract {
	/** Content may have dropped it since, so always handle a miss. */
	readonly contractId: string;
	/** Towards the `target` of its goal. */
	readonly progress: number;
}

export interface SeasonProgress {
	/** All Marks earned in the season. They decide which tiers are reached, and so what was paid. */
	readonly marks: number;
	readonly finishedWeeklies: readonly string[];
	/** Of the oldest weekly contract that is open and not finished. */
	readonly weeklyProgress: number;
}

export interface OffSeasonProgress {
	/** Marks towards the next case. */
	readonly marks: number;
	readonly weekly: WaitingContract | null;
}

/** An item that the player may still choose, also after the season has ended. */
export interface ItemChoice {
	readonly seasonId: string;
	readonly rarity: Rarity;
}

/**
 * Everything that Tours remember. It holds no date, because the latest day seen is already in
 * `PermanentState.latestDay`.
 */
export interface TourState {
	/** Its own generator, so that contracts never change what cases drop. */
	readonly rng: RngState;
	/** Daily contracts, oldest first. All of them advance at once. */
	readonly contracts: readonly WaitingContract[];
	/** One contract can be swapped each day. */
	readonly swapUsed: boolean;
	/** By season id, and kept for good. Seasons without an entry were never played. */
	readonly seasons: Readonly<Record<string, SeasonProgress>>;
	/** Waits during a season and goes on after it, so a clock that is briefly wrong loses nothing. */
	readonly offSeason: OffSeasonProgress;
	readonly itemChoices: readonly ItemChoice[];
	/** Kind of cosmetic to the id of the one in use. Those owned follow from the Marks. */
	readonly looks: Readonly<Record<string, string>>;
}

export const NEW_SEASON: SeasonProgress = { marks: 0, finishedWeeklies: [], weeklyProgress: 0 };
export const NEW_OFF_SEASON: OffSeasonProgress = { marks: 0, weekly: null };

/** An id such as "constructor" must not hit the prototype. */
export function seasonProgress({ seasons }: TourState, seasonId: string): SeasonProgress {
	return Object.hasOwn(seasons, seasonId) ? (seasons[seasonId] ?? NEW_SEASON) : NEW_SEASON;
}
