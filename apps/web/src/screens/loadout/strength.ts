import type { Content, Rarity } from '@cscremental/content';
import {
	copyPower,
	copyPowerInSeat,
	cupsUntilRank,
	RANKS,
	RARITIES,
	seatRarity,
	type GameState,
	type OwnedCopy,
	type Rank,
	type SeatId,
} from '@cscremental/sim';

/** What stops a player from using an item at full strength. */
export interface HeldBack {
	/** The rarity the item counts as until then. */
	readonly worksAs: Rarity;
	readonly until: Rank;
	/** Cups to win before that. */
	readonly cups: number;
	/** What the item will multiply income by at that rank. */
	readonly powerThen: number;
}

export function heldBack(
	state: GameState,
	content: Content,
	seat: SeatId,
	copy: OwnedCopy,
): HeldBack | null {
	const limit = seatRarity(state, seat);
	const rarity = content.items.get(copy.itemId)?.rarity;
	if (!limit || !rarity || RARITIES.indexOf(rarity) <= RARITIES.indexOf(limit)) return null;
	const until = RANKS.find((rank) => rank.rarity === rarity);
	if (!until) return null;
	return {
		worksAs: limit,
		until,
		cups: cupsUntilRank(state, content, seat, until.id),
		powerThen: powerAtRank(state, content, seat, copy, until),
	};
}

function powerAtRank(
	state: GameState,
	content: Content,
	seat: SeatId,
	copy: OwnedCopy,
	{ caliber }: Rank,
): number {
	const recruit = state.run.recruits[seat];
	if (!recruit) return copyPower(copy, content);
	const recruits = { ...state.run.recruits, [seat]: { ...recruit, caliber } };
	return copyPowerInSeat({ ...state, run: { ...state.run, recruits } }, content, copy, seat);
}

/**
 * What to compare copies for a seat by. While nobody plays there, every copy counts as 1, so this
 * gives their full strength instead.
 */
export function choicePower(
	state: GameState,
	content: Content,
	seat: SeatId,
	copy: OwnedCopy,
): number {
	return seatRarity(state, seat)
		? copyPowerInSeat(state, content, copy, seat)
		: copyPower(copy, content);
}

export const cupsText = (cups: number) => (cups === 1 ? '1 more cup' : `${cups} more cups`);
