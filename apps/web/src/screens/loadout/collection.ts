import { RARITIES, SLOTS, type Content, type Item, type Rarity } from '@cscremental/content';
import {
	SEATS,
	type OwnedCopy,
	type PermanentState,
	type SeatId,
	type SlotId,
	type Stars,
} from '@cscremental/sim';
import { countCombines } from './combine.ts';

export interface Place {
	readonly seat: SeatId;
	readonly slot: SlotId;
}

/** All copies of one item with the same stars. */
export interface Stack {
	/** Such as `launch-blade-gold/3`. */
	readonly key: string;
	readonly item: Item;
	readonly stars: Stars;
	/** The one with the best wear. */
	readonly best: OwnedCopy;
	/** Not sorted. A stack can hold thousands, so only the open one is worth sorting. */
	readonly copies: readonly OwnedCopy[];
	/** How many of them a seat uses, including those in a slot the tree hasn't opened. */
	readonly worn: number;
	/** How many of those sit in a slot that is still locked, so they don't multiply income yet. */
	readonly slotLocked: number;
	readonly locked: number;
	/** How many times three of them can be combined. */
	readonly combines: number;
}

export interface Collection {
	/** Rarest first, then most stars. */
	readonly stacks: readonly Stack[];
	/** The copies that seats use, by copy id. */
	readonly worn: ReadonlyMap<number, OwnedCopy>;
	/** Where each of those copies is, by copy id. */
	readonly places: ReadonlyMap<number, Place>;
	/** The ones among them that are pinned, so no other seat can take them. */
	readonly pinned: ReadonlySet<number>;
}

export const stackKey = (itemId: string, stars: Stars) => `${itemId}/${stars}`;

/** Goes through the inventory once. Skips items that content no longer has. */
export function buildCollection(
	{ inventory, loadouts }: Pick<PermanentState, 'inventory' | 'loadouts'>,
	content: Content,
	open: readonly SlotId[],
): Collection {
	const places = new Map<number, Place>();
	const pinned = new Set<number>();
	for (const seat of SEATS) {
		for (const slot of SLOTS) {
			const equipped = loadouts[seat][slot];
			if (!equipped) continue;
			places.set(equipped.copyId, { seat, slot });
			if (equipped.pinned) pinned.add(equipped.copyId);
		}
	}

	const worn = new Map<number, OwnedCopy>();
	const groups = new Map<string, OwnedCopy[]>();
	for (const copy of inventory) {
		if (places.has(copy.id)) worn.set(copy.id, copy);
		const key = stackKey(copy.itemId, copy.stars);
		const group = groups.get(key);
		if (group) group.push(copy);
		else groups.set(key, [copy]);
	}

	const stacks = [...groups].flatMap(([key, copies]): Stack[] => {
		const [first] = copies;
		const item = content.items.get(first?.itemId ?? '');
		if (!first || !item) return [];
		return [
			{
				key,
				item,
				stars: first.stars,
				best: copies.reduce((best, copy) => (copy.wear < best.wear ? copy : best)),
				copies,
				worn: copies.filter(({ id }) => places.has(id)).length,
				slotLocked: copies.filter(({ id }) => {
					const place = places.get(id);
					return place !== undefined && !open.includes(place.slot);
				}).length,
				locked: copies.filter(({ locked }) => locked).length,
				combines: countCombines(copies, places),
			},
		];
	});
	return { stacks: stacks.sort(byRarity), worn, places, pinned };
}

/** Rarest first, then most stars. */
function byRarity(a: Stack, b: Stack): number {
	return (
		RARITIES.indexOf(b.item.rarity) - RARITIES.indexOf(a.item.rarity) ||
		b.stars - a.stars ||
		SLOTS.indexOf(a.item.slot) - SLOTS.indexOf(b.item.slot) ||
		a.item.name.localeCompare(b.item.name)
	);
}

export type Sort = 'rarity' | 'power' | 'wear' | 'count';
export type Show = 'all' | 'combinable' | 'loose' | 'locked';

export interface View {
	readonly slot: SlotId | 'all';
	readonly rarity: Rarity | 'all';
	readonly show: Show;
	readonly sort: Sort;
}

/** Ties keep the order of `buildCollection`, because sorting is stable. */
const SORTS: Readonly<
	Record<Sort, (powerOf: (stack: Stack) => number) => (a: Stack, b: Stack) => number>
> = {
	rarity: () => byRarity,
	power: (powerOf) => (a, b) => powerOf(b) - powerOf(a),
	wear: () => (a, b) => a.best.wear - b.best.wear,
	count: () => (a, b) => b.copies.length - a.copies.length,
};

const SHOWS: Readonly<Record<Show, (stack: Stack) => boolean>> = {
	all: () => true,
	combinable: (stack) => stack.combines > 0,
	loose: ({ copies, worn }) => copies.length > worn,
	locked: ({ locked }) => locked > 0,
};

export function viewStacks(
	stacks: readonly Stack[],
	{ slot, rarity, show, sort }: View,
	powerOf: (stack: Stack) => number,
): Stack[] {
	return stacks
		.filter(
			(stack) =>
				(slot === 'all' || stack.item.slot === slot) &&
				(rarity === 'all' || stack.item.rarity === rarity) &&
				SHOWS[show](stack),
		)
		.sort(SORTS[sort](powerOf));
}

/** A copy that a slot could use instead of its present one. */
export interface SlotChoice {
	/** The best-worn loose copy of its stack, or one that another seat uses. */
	readonly copy: OwnedCopy;
	readonly item: Item;
	/** Loose copies in the stack. 1 for a copy that a seat uses. */
	readonly count: number;
	readonly usedBy: SeatId | null;
	/** Pinned by that seat, so it has to be unpinned there first. */
	readonly isPinned: boolean;
}

/** Strongest first. One choice per stack, plus every copy that another seat uses. */
export function slotChoices(
	{ stacks, places, pinned }: Collection,
	{ seat, slot }: Place,
	powerOf: (copy: OwnedCopy) => number,
): SlotChoice[] {
	return stacks
		.filter(({ item }) => item.slot === slot)
		.flatMap(({ item, copies }): SlotChoice[] => {
			const choices: SlotChoice[] = [];
			let best: OwnedCopy | undefined;
			let count = 0;
			for (const copy of copies) {
				const usedBy = places.get(copy.id)?.seat;
				if (usedBy !== undefined) {
					if (usedBy !== seat) {
						choices.push({ copy, item, count: 1, usedBy, isPinned: pinned.has(copy.id) });
					}
					continue;
				}
				count++;
				if (!best || copy.wear < best.wear) best = copy;
			}
			return best
				? [{ copy: best, item, count, usedBy: null, isPinned: false }, ...choices]
				: choices;
		})
		.sort((a, b) => powerOf(b.copy) - powerOf(a.copy));
}
