import type { Content } from '@cscremental/content';
import { atLevel, type ActiveModifier } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import { SEATS, type GameState, type SeatId } from '../state.ts';
import { RANKS, type Rank } from './numbers.ts';

export { OFFERS_PER_SEAT, RANKS, START_CALIBER, type Rank } from './numbers.ts';

export type RecruitCommand =
	/** `offer` is the position in `run.offers[seat]`. */
	| { readonly type: 'signRecruit'; readonly seat: SeatId; readonly offer: number }
	/** Signs the Coach's pick for every open seat. */
	| { readonly type: 'signCoachPicks' }
	/** One alias per seat. Null removes the star. */
	| { readonly type: 'starAlias'; readonly seat: SeatId; readonly aliasId: string | null }
	/** The player takes the seat, and its recruit waits on the bench. */
	| { readonly type: 'subIn'; readonly seat: SeatId }
	| { readonly type: 'subOut' };

export type RecruitEvent =
	| { readonly type: 'recruitSigned'; readonly seat: SeatId }
	/** The first full team, which unlocks subbing out and the Coach. Happens once per save. */
	| { readonly type: 'firstTeamCompleted' }
	| { readonly type: 'rankReached'; readonly seat: SeatId; readonly rank: Rank['id'] };

/**
 * Missing: offers for open seats, signing, Caliber for each `cupWon`, and subbing in and out. That is
 * `r10`. With the first full team, it sets both `subOutUnlocked` and `coachUnlocked`. On
 * `ascended`, it fills `lastRunAliases` from the event and offers a new team.
 */
export const recruitRules: FeatureRules<RecruitCommand> = {
	commands: {
		signRecruit: notBuilt,
		signCoachPicks: notBuilt,
		starAlias: notBuilt,
		subIn: notBuilt,
		subOut: notBuilt,
	},
};

/** Zero after the first ascension, when the whole team is free. */
export function signingPrice(state: GameState, content: Content, seat: SeatId): Num {
	return num(state.permanent.ascensions > 0 ? 0 : (content.seats.get(seat)?.baseCost ?? 0));
}

/** Missing: always the first offer. The position of the Coach's pick, or null without offers. */
export function coachPick(state: GameState, content: Content, seat: SeatId): number | null {
	void content;
	return state.run.offers[seat].length > 0 ? 0 : null;
}

export function rankOf(caliber: number): Rank {
	return RANKS.findLast((rank) => caliber >= rank.caliber) ?? RANKS[0];
}

/** Missing: always 0. How many more cups the recruit in a seat must win to reach a rank. */
export function cupsUntilRank(
	state: GameState,
	content: Content,
	seat: SeatId,
	rank: Rank['id'],
): number {
	void state;
	void content;
	void seat;
	void rank;
	return 0;
}

/** Every signed recruit counts, on the bench too. */
export function traitModifiers(state: GameState, content: Content): ActiveModifier[] {
	return SEATS.flatMap((seat) => {
		const trait = content.traits.get(state.run.recruits[seat]?.traitId ?? '');
		return trait ? [atLevel(trait.modifier, 1)] : [];
	});
}
