import type { Content, Rarity } from '@cscremental/content';
import type { ActiveModifier } from '../modifiers.ts';
import { keepLatest } from '../latest.ts';
import { num, type Num } from '../num.ts';
import type { FeatureRules } from '../rules.ts';
import {
	SEATS,
	SLOTS,
	type EquippedCopy,
	type GameState,
	type OwnedCopy,
	type SeatId,
	type SlotId,
} from '../state.ts';
import { hasSeasonEnded } from '../tours/index.ts';
import { ownedNodes } from '../tree/index.ts';
import { combine, exchange, exchangeAll, settle, spareItems } from './combine.ts';
import { equippedIds, equipSeats } from './equip.ts';
import { MAX_STARS, SPARES_PER_ITEM, START_SLOTS } from './numbers.ts';
import { copiesById, equippedCopy, seatPower, seatRarity } from './power.ts';

export { COPIES_PER_STAR, FAVOURITE_BONUS, MAX_STARS, SPARES_PER_ITEM } from './numbers.ts';
export { copyPower, copyPowerInSeat, seatPower, seatRarity } from './power.ts';
export { spareItems } from './combine.ts';
export { WEAR_BANDS, wearBand, type WearBand } from './wear.ts';

export type ItemCommand =
	/**
	 * The first one gains the star and keeps its id, and the other two are used up. Only the first may
	 * be equipped, and none may be locked. All three are the same item, but once a Tour is over, normal
	 * copies of the same slot and rarity can also raise an item from it.
	 */
	| { readonly type: 'combineCopies'; readonly copyIds: readonly [number, number, number] }
	| { readonly type: 'setCopyLocked'; readonly copyId: number; readonly locked: boolean }
	/**
	 * Null empties the slot. A copy from another seat trades places with the one in this slot, unless
	 * it is pinned there. The slot stays pinned if it was.
	 */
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
	/**
	 * Fills every slot that isn't pinned, for one seat or, with null, for the whole team. One seat
	 * never takes a copy from another.
	 */
	| { readonly type: 'equipBest'; readonly seat: SeatId | null }
	/** Pays with spare copies of `rarity` for one of its `spareItems`. */
	| { readonly type: 'exchangeSpares'; readonly rarity: Rarity; readonly itemId: string };

export type ItemEvent =
	| {
			readonly type: 'copyUpgraded';
			/** With its new stars and wear. */
			readonly copy: OwnedCopy;
	  }
	| {
			/** By the player, or by the Coach right after an automatic ascension. */
			readonly type: 'sparesExchanged';
			/** Of the spare copies. */
			readonly rarity: Rarity;
			readonly copy: OwnedCopy;
	  };

/**
 * Combining and equipping by itself follows cases, new recruits and new ranks. A command does only
 * what it says, so a player can combine many stacks in a row without copies moving in between.
 */
export const itemRules: FeatureRules<ItemCommand> = {
	commands: {
		combineCopies: (state, { copyIds }, rules) => {
			const owned = copiesById(state.permanent.inventory);
			const copies = copyIds.flatMap((id) => owned.get(id) ?? []);
			const [target, ...usedUp] = copies;
			if (!target || copies.length < copyIds.length) return 'unknown-id';
			if (new Set(copyIds).size < copyIds.length) return 'unavailable';
			const { itemId, stars } = target;
			if (!rules.content.items.has(itemId)) return 'unknown-id';
			if (
				usedUp.some((copy) => copy.stars !== stars || !canRaise(state, rules.content, copy, itemId))
			) {
				return 'unavailable';
			}
			if (stars >= MAX_STARS) return 'max-level';
			if (copies.some(({ locked }) => locked)) return 'locked';
			const equipped = equippedIds(state);
			if (usedUp.some(({ id }) => equipped.has(id))) return 'unavailable';
			return combine(state, rules, [{ target, usedUp }]);
		},

		setCopyLocked: (state, { copyId, locked }) => {
			const { inventory } = state.permanent;
			if (!copiesById(inventory).has(copyId)) return 'unknown-id';
			return {
				...state,
				permanent: {
					...state.permanent,
					inventory: inventory.map((copy) => (copy.id === copyId ? { ...copy, locked } : copy)),
				},
			};
		},

		equipCopy: (state, { seat, slot, copyId }, { content }) => {
			const { inventory, loadouts } = state.permanent;
			if (!openSlots(state, content).includes(slot)) return 'locked';
			const previous = loadouts[seat][slot];
			if (copyId === null) return withSlot(state, seat, slot, null);

			const copy = copiesById(inventory).get(copyId);
			const item = copy && content.items.get(copy.itemId);
			if (!item) return 'unknown-id';
			if (item.slot !== slot) return 'unavailable';
			if (previous?.copyId === copyId) return state;

			let next = state;
			const other = SEATS.find((id) => loadouts[id][slot]?.copyId === copyId);
			if (other) {
				if (loadouts[other][slot]?.pinned) return 'unavailable';
				const traded = previous && { copyId: previous.copyId, pinned: false };
				next = withSlot(next, other, slot, traded);
			} else if (equippedIds(state).has(copyId)) {
				// Content moved the item to another slot while this copy was equipped.
				return 'unavailable';
			}
			return withSlot(next, seat, slot, { copyId, pinned: previous?.pinned ?? false });
		},

		setSlotPinned: (state, { seat, slot, pinned }, { content }) => {
			const equipped = state.permanent.loadouts[seat][slot];
			if (pinned && !openSlots(state, content).includes(slot)) return 'locked';
			if (!equipped) return 'unavailable';
			return withSlot(state, seat, slot, { ...equipped, pinned });
		},

		equipBest: (state, { seat }, { content }) =>
			equipSeats(state, content, seat === null ? SEATS : [seat]),

		exchangeSpares: (state, { rarity, itemId }, rules) => {
			if (!rules.content.items.has(itemId)) return 'unknown-id';
			if (!spareItems(rules.content, rarity).includes(itemId)) return 'unavailable';
			if (state.permanent.spares[rarity].count < SPARES_PER_ITEM) return 'too-expensive';
			return exchange(state, rules, rarity, itemId);
		},
	},

	onEvent: (state, event, rules) => {
		if (event.type === 'casesOpened') return settle(state, rules);
		// The drops of waiting cases are here already, but their own event comes later.
		if (event.type === 'autoAscended') return exchangeAll(state, rules);
		// The ranks and favourite slots decide who gets which copy.
		if (event.type === 'recruitSigned' || event.type === 'rankReached') {
			return equipSeats(state, rules.content, SEATS);
		}
		return state;
	},
};

/** Nobody should be stuck with an unfinished item that no case drops any more. */
function canRaise(state: GameState, content: Content, copy: OwnedCopy, itemId: string): boolean {
	if (copy.itemId === itemId) return true;
	const item = content.items.get(copy.itemId);
	const target = content.items.get(itemId);
	const { latestDay } = state.permanent;
	if (!item || item.seasonId !== undefined || !target?.seasonId || latestDay === null) return false;
	if (item.slot !== target.slot || item.rarity !== target.rarity) return false;
	return hasSeasonEnded(content, target.seasonId, latestDay);
}

function withSlot(
	state: GameState,
	seat: SeatId,
	slot: SlotId,
	equipped: EquippedCopy | null,
): GameState {
	const { loadouts } = state.permanent;
	const loadout = { ...loadouts[seat], [slot]: equipped };
	return {
		...state,
		permanent: { ...state.permanent, loadouts: { ...loadouts, [seat]: loadout } },
	};
}

/** In display order. */
export function openSlots(state: GameState, content: Content): SlotId[] {
	const opened = ownedNodes(state, content).map(({ node }) => node.opensSlot);
	return SLOTS.filter((slot) => START_SLOTS.includes(slot) || opened.includes(slot));
}

/** Item ids that count right now: in an open slot of a seat with a player. */
export function wornItemIds(state: GameState, content: Content): string[] {
	return openSlots(state, content).flatMap((slot) =>
		SEATS.flatMap(
			(seat) => (seatRarity(state, seat) && equippedCopy(state, content, seat, slot)?.itemId) ?? [],
		),
	);
}

/** The average of the five seats in one slot, whether it is open or not. */
export function slotPower(state: GameState, content: Content, slot: SlotId): number {
	const powers = SEATS.map((seat) => seatPower(state, content, seat, slot));
	return powers.reduce((sum, power) => sum + power, 0) / SEATS.length;
}

/** Everything that decides what the equipped items do. Training a recruit changes none of it. */
function equipmentParts({ run, permanent }: GameState, content: Content): unknown[] {
	const { inventory, loadouts, treeLevels } = permanent;
	const parts: unknown[] = [
		content,
		inventory,
		loadouts,
		treeLevels,
		run.player.isIn,
		run.player.seat,
	];
	for (const seat of SEATS) {
		const recruit = run.recruits[seat];
		parts.push(recruit?.caliber, recruit?.favouriteSlot);
	}
	return parts;
}

/** What all equipped items together multiply income by. */
export const itemPower = keepLatest(equipmentParts, (state, content): Num =>
	openSlots(state, content).reduce(
		(power, slot) => power.mul(slotPower(state, content, slot)),
		num(1),
	),
);

/**
 * The side effects in open slots, averaged over the five seats. A seat without a player, an item or
 * the same kind of effect counts as no change. Rank, stars and favourite slots don't matter here.
 */
export const itemModifiers = keepLatest(equipmentParts, (state, content): ActiveModifier[] =>
	openSlots(state, content).flatMap((slot) => {
		const effects = SEATS.flatMap((seat) => {
			const copy = seatRarity(state, seat) && equippedCopy(state, content, seat, slot);
			return (copy && content.items.get(copy.itemId)?.sideEffect) ?? [];
		});
		const kinds = new Map(effects.map((effect) => [`${effect.stat}/${effect.op}`, effect]));
		return [...kinds.values()].map(({ stat, op }) => {
			const same = effects.filter((effect) => effect.stat === stat && effect.op === op);
			const neutral = op === 'multiply' ? SEATS.length - same.length : 0;
			const sum = same.reduce((total, { value }) => total.add(value), num(neutral));
			return { stat, op, value: sum.div(SEATS.length) };
		});
	}),
);
