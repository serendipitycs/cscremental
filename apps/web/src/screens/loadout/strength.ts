import type { Content, Rarity } from '@cscremental/content';
import {
	cupsUntilRank,
	RANKS,
	rankOf,
	RARITIES,
	type GameState,
	type Rank,
	type SeatId,
} from '@cscremental/sim';

/** What stops a recruit from using an item at full strength. */
export interface HeldBack {
	/** The rarity the item counts as until then. */
	readonly worksAs: Rarity;
	readonly until: Rank;
	/** Cups to win before that, or 0 when the rules can't tell. */
	readonly cups: number;
}

/** The best rarity that the recruit in a seat can use. Undefined while nobody is signed. */
export function rarityLimit(state: GameState, seat: SeatId): Rarity | undefined {
	const recruit = state.run.recruits[seat];
	return recruit ? rankOf(recruit.caliber).rarity : undefined;
}

export function heldBack(
	state: GameState,
	content: Content,
	seat: SeatId,
	rarity: Rarity,
): HeldBack | null {
	const limit = rarityLimit(state, seat);
	if (limit === undefined || RARITIES.indexOf(rarity) <= RARITIES.indexOf(limit)) return null;
	const until = RANKS.find((rank) => rank.rarity === rarity);
	if (!until) return null;
	return { worksAs: limit, until, cups: cupsUntilRank(state, content, seat, until.id) };
}

export const cupsText = (cups: number) => (cups === 1 ? '1 more cup' : `${cups} more cups`);
