import type { Content, Seat } from '@cscremental/content';
import {
	cupsUntilRank,
	openSlots,
	RANKS,
	rankOf,
	SEATS,
	type GameState,
	type Recruit,
	type RunState,
	type SeatId,
	type SlotId,
} from '@cscremental/sim';
import type { ScreenProps } from '../../ui/screens.ts';

type Offers = RunState['offers'];

/** What each part of the screen gets. */
export interface PartProps extends Pick<ScreenProps, 'content' | 'dispatch'> {
	readonly state: GameState;
}

export const seatHeadingId = (seat: SeatId) => `recruit-seat-${seat}`;
export const seatOffersId = (seat: SeatId) => `recruit-offers-${seat}`;

/** A favourite in a locked slot does nothing until the tree opens that slot. */
export const isSlotLocked = (state: GameState, content: Content, slot: SlotId): boolean =>
	!openSlots(state, content).includes(slot);

/**
 * True when a starred recruit, offered or already signed, has a favourite slot that is still locked.
 * The star hint then says so.
 */
export function starredFavouriteIsLocked(state: GameState, content: Content): boolean {
	for (const seat of SEATS) {
		const aliasId = state.permanent.starredAliases[seat];
		if (aliasId === null) continue;
		const offer = state.run.offers[seat].find((entry) => entry.aliasId === aliasId);
		const recruit = state.run.recruits[seat];
		const slot =
			offer?.favouriteSlot ?? (recruit?.aliasId === aliasId ? recruit.favouriteSlot : null);
		if (slot !== null && isSlotLocked(state, content, slot)) return true;
	}
	return false;
}

/** What the player must do to open a seat in the first run. */
export function howToOpen({ opensAfter }: Seat, content: Content): string {
	if (!opensAfter) return 'Opens soon';
	if (opensAfter.kind === 'cup') {
		return `Win the ${content.cups.get(opensAfter.cupId)?.name ?? 'next cup'}`;
	}
	return `Buy ${content.aimUpgrades.get(opensAfter.aimUpgradeId)?.name ?? 'the next aim upgrade'}`;
}

/** How far a recruit is between two ranks, from 0 to 1, and what the next one takes. */
export function rankProgress(
	state: GameState,
	content: Content,
	seat: SeatId,
	{ caliber }: Recruit,
): { value: number; text: string } {
	const rank = rankOf(caliber);
	const next = RANKS[RANKS.indexOf(rank) + 1];
	if (!next) return { value: 1, text: 'Top rank' };
	const cups = cupsUntilRank(state, content, seat, next.id);
	return {
		value: (caliber - rank.caliber) / (next.caliber - rank.caliber),
		text: `${next.name} in ${cups} ${cups === 1 ? 'cup' : 'cups'}`,
	};
}

/**
 * The offers to show. A signed seat keeps its offers until no seat is left to fill, so that signing
 * one recruit never moves another button under the player's finger. Returns `shown` when nothing
 * changed.
 */
export function offersToShow(shown: Offers, current: Offers): Offers {
	const isDone = SEATS.every((seat) => current[seat].length === 0);
	const next = { ...current };
	if (!isDone) {
		for (const seat of SEATS) if (current[seat].length === 0) next[seat] = shown[seat];
	}
	return SEATS.every((seat) => next[seat] === shown[seat]) ? shown : next;
}
