import type { Content, Rarity } from '@cscremental/content';
import { joiningCaliber, rankOf } from '../recruits/caliber.ts';
import { RARITIES, type GameState, type OwnedCopy, type SeatId, type SlotId } from '../state.ts';
import { BASE_BONUS, FAVOURITE_BONUS, RARITY_STEP, STAR_STEP, WEAR_BONUS } from './numbers.ts';

/**
 * What one copy multiplies income by. `limit` is the best rarity its recruit can use, and a rarer
 * copy counts as that one. Leave it out to show the full strength. An item that content no longer
 * has does nothing.
 */
export function copyPower(copy: OwnedCopy, content: Content, limit: Rarity = 'gold'): number {
	const item = content.items.get(copy.itemId);
	if (!item) return 1;
	const rarity = Math.min(RARITIES.indexOf(item.rarity), RARITIES.indexOf(limit));
	return powerOf(rarity, copy.stars, copy.wear);
}

/** `rarity` is the position in `RARITIES`. */
export function powerOf(rarity: number, stars: number, wear: number): number {
	const bonus = BASE_BONUS * RARITY_STEP ** rarity * STAR_STEP ** (stars - 1);
	return (1 + bonus) * (1 + WEAR_BONUS * (1 - wear));
}

/**
 * The best rarity that a seat uses at full strength, or null while nobody plays there. A recruit on
 * the bench still counts, so subbing in never lowers income. A player whose seat has no recruit yet
 * has the rank a new recruit would get, so signing one never lowers it either.
 */
export function seatRarity({ run }: GameState, seat: SeatId): Rarity | null {
	const recruit = run.recruits[seat];
	if (recruit) return rankOf(recruit.caliber).rarity;
	return run.player.isIn && run.player.seat === seat ? rankOf(joiningCaliber(run)).rarity : null;
}

/** How much more items count because the recruit of a seat likes the slot, or 1. */
export function favouriteBonus({ run }: GameState, seat: SeatId, slot: SlotId): number {
	return run.recruits[seat]?.favouriteSlot === slot ? 1 + FAVOURITE_BONUS : 1;
}

const indexes = new WeakMap<readonly OwnedCopy[], ReadonlyMap<number, OwnedCopy>>();

/** Every tick looks up all equipped copies, so the index is kept for as long as the inventory. */
export function copiesById(inventory: readonly OwnedCopy[]): ReadonlyMap<number, OwnedCopy> {
	let index = indexes.get(inventory);
	if (!index) {
		index = new Map(inventory.map((copy) => [copy.id, copy]));
		indexes.set(inventory, index);
	}
	return index;
}

/** Null when the slot is empty, or when content no longer has the item or moved it elsewhere. */
export function equippedCopy(
	{ permanent }: GameState,
	content: Content,
	seat: SeatId,
	slot: SlotId,
): OwnedCopy | null {
	const equipped = permanent.loadouts[seat][slot];
	const copy = equipped && copiesById(permanent.inventory).get(equipped.copyId);
	return copy && content.items.get(copy.itemId)?.slot === slot ? copy : null;
}

/**
 * What a copy counts as in one seat right now, whether it is there or not. Includes the recruit's
 * rank and favourite slot. It is 1 while nobody plays in the seat.
 */
export function copyPowerInSeat(
	state: GameState,
	content: Content,
	copy: OwnedCopy,
	seat: SeatId,
): number {
	const limit = seatRarity(state, seat);
	const item = content.items.get(copy.itemId);
	if (!limit || !item) return 1;
	return copyPower(copy, content, limit) * favouriteBonus(state, seat, item.slot);
}

/** What the item in one slot of one seat counts as right now, or 1 without an item. */
export function seatPower(state: GameState, content: Content, seat: SeatId, slot: SlotId): number {
	const copy = equippedCopy(state, content, seat, slot);
	return copy ? copyPowerInSeat(state, content, copy, seat) : 1;
}
