import type { Content, Rarity } from '@cscremental/content';
import type { ActiveModifier } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import { SLOTS, type GameState, type OwnedCopy, type SeatId, type SlotId } from '../state.ts';
import { ownedNodes } from '../tree/index.ts';
import { START_SLOTS } from './numbers.ts';

export { SPARES_PER_ITEM } from './numbers.ts';

export type ItemCommand =
	/** The first one gains the star and keeps its id, and the other two are used up. */
	| { readonly type: 'combineCopies'; readonly copyIds: readonly [number, number, number] }
	| { readonly type: 'setCopyLocked'; readonly copyId: number; readonly locked: boolean }
	/** Null empties the slot. */
	| {
			readonly type: 'equipCopy';
			readonly seat: SeatId;
			readonly slot: SlotId;
			readonly copyId: number | null;
	  }
	| {
			readonly type: 'setSlotPinned';
			readonly seat: SeatId;
			readonly slot: SlotId;
			readonly pinned: boolean;
	  }
	/** Fills every slot that isn't pinned, for one seat or, with null, for the whole team. */
	| { readonly type: 'equipBest'; readonly seat: SeatId | null }
	/** Pays with spare copies of `rarity` for an item of the next one. */
	| { readonly type: 'exchangeSpares'; readonly rarity: Rarity; readonly itemId: string };

export type ItemEvent = {
	readonly type: 'copyUpgraded';
	/** With its new stars and wear. */
	readonly copy: OwnedCopy;
};

/**
 * Missing: everything about owned items. That is `i2`. It combines and equips by itself after
 * `casesOpened`, and equips again after `recruitSigned` and `rankReached`.
 */
export const itemRules: FeatureRules<ItemCommand> = {
	commands: {
		combineCopies: notBuilt,
		setCopyLocked: notBuilt,
		equipCopy: notBuilt,
		setSlotPinned: notBuilt,
		equipBest: notBuilt,
		exchangeSpares: notBuilt,
	},
};

/** In display order. */
export function openSlots(state: GameState, content: Content): SlotId[] {
	const opened = ownedNodes(state, content).map(({ node }) => node.opensSlot);
	return SLOTS.filter((slot) => START_SLOTS.includes(slot) || opened.includes(slot));
}

/**
 * Missing: always 1. What one copy multiplies income by. `limit` is the best rarity its recruit can
 * use, and a rarer copy counts as that one. Leave it out to show the full strength.
 */
export function copyPower(copy: OwnedCopy, content: Content, limit?: Rarity): number {
	void copy;
	void content;
	void limit;
	return 1;
}

/** Missing: always 1. The average of the five seats in one slot. */
export function slotPower(state: GameState, content: Content, slot: SlotId): number {
	void state;
	void content;
	void slot;
	return 1;
}

/** What all equipped items together multiply income by. */
export function itemPower(state: GameState, content: Content): Num {
	return openSlots(state, content).reduce(
		(power, slot) => power.mul(slotPower(state, content, slot)),
		num(1),
	);
}

/** Missing: always empty. The side effects, averaged over the five seats. */
export function itemModifiers(state: GameState, content: Content): ActiveModifier[] {
	void state;
	void content;
	return [];
}
