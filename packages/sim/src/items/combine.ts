import type { Content, Rarity } from '@cscremental/content';
import type { Rules } from '../rules.ts';
import {
	RARITIES,
	SEATS,
	SLOTS,
	type GameState,
	type OwnedCopy,
	type SlotId,
	type SpareCopies,
	type Stars,
} from '../state.ts';
import { openSlots } from './index.ts';
import { equippedIds, equipSeats } from './equip.ts';
import { COPIES_PER_STAR, MAX_STARS, SPARES_PER_ITEM } from './numbers.ts';
import { copyPower, powerOf } from './power.ts';

/**
 * What the Coach does with new copies: he fills the seats, combines what is left and puts useless
 * copies with the spares. Filling the seats again can free a copy that nobody needs any more, so he
 * repeats it until nothing changes. Locked and equipped copies are never used up.
 */
export function settle(state: GameState, rules: Rules): GameState {
	let next = equipSeats(state, rules.content, SEATS);
	for (;;) {
		const sorted = combineLoose(next, rules) ?? spareUseless(next, rules);
		const changed = sorted ?? equipSeats(next, rules.content, SEATS);
		if (changed === next) return next;
		next = changed;
	}
}

export interface Combination {
	/** Gains the star and the best wear of all, and keeps its id. */
	readonly target: OwnedCopy;
	readonly usedUp: readonly OwnedCopy[];
}

/** No copy may be in two of the combinations. */
export function combine(
	state: GameState,
	{ emit }: Rules,
	combinations: readonly Combination[],
): GameState {
	const upgraded = new Map<number, OwnedCopy>();
	const gone = new Set<number>();
	for (const { target, usedUp } of combinations) {
		const copy: OwnedCopy = {
			...target,
			stars: (target.stars + 1) as Stars,
			wear: Math.min(target.wear, ...usedUp.map(({ wear }) => wear)),
		};
		upgraded.set(copy.id, copy);
		for (const { id } of usedUp) gone.add(id);
		emit({ type: 'copyUpgraded', copy });
	}
	const inventory = state.permanent.inventory
		.filter(({ id }) => !gone.has(id))
		.map((copy) => upgraded.get(copy.id) ?? copy);
	return { ...state, permanent: { ...state.permanent, inventory } };
}

/**
 * Raises every stack by one star as often as it can. Doing them all before the inventory is ranked
 * again keeps opening thousands of cases fast. It is safe, because the copies in use only get
 * stronger, so a loose one can't become needed on the way. Null when there is nothing to combine.
 */
function combineLoose(state: GameState, rules: Rules): GameState | null {
	const needed = neededIds(state, rules.content);
	const stacks = new Map<string, OwnedCopy[]>();
	for (const copy of state.permanent.inventory) {
		if (copy.locked || copy.stars >= MAX_STARS || !rules.content.items.has(copy.itemId)) continue;
		const key = `${copy.itemId}/${copy.stars}`;
		const stack = stacks.get(key);
		if (stack) stack.push(copy);
		else stacks.set(key, [copy]);
	}
	const combinations = [...stacks.values()].flatMap((stack) => combinationsOf(stack, needed));
	return combinations.length > 0 ? combine(state, rules, combinations) : null;
}

/** The best wear always moves up a star, and the rest are the worst ones. */
function combinationsOf(stack: readonly OwnedCopy[], needed: ReadonlySet<number>): Combination[] {
	const sorted = stack.toSorted((a, b) => a.wear - b.wear);
	const inUse = sorted.filter(({ id }) => needed.has(id));
	const loose = sorted.filter(({ id }) => !needed.has(id));
	const combinations: Combination[] = [];
	// A copy in use can gain the star where it is, but it can't be used up.
	while (loose.length >= COPIES_PER_STAR - Math.min(inUse.length, 1)) {
		const looseIsBest = inUse.length === 0 || loose[0]!.wear < inUse[0]!.wear;
		const best = looseIsBest ? loose.shift()! : inUse.shift()!;
		const target = (looseIsBest && inUse.pop()) || best;
		const usedUp = target === best ? [] : [best];
		usedUp.push(...loose.splice(usedUp.length - (COPIES_PER_STAR - 1)));
		combinations.push({ target, usedUp });
	}
	return combinations;
}

/**
 * Equipped copies, and the best five of each slot at full strength. The second group matters while
 * recruits still climb the ranks: they may use other copies for now, but want these later.
 */
function neededIds(state: GameState, content: Content): Set<number> {
	const strongest = [...strongestCopies(state, content).values()].flat();
	return new Set([...equippedIds(state), ...strongest.map(({ id }) => id)]);
}

interface RankedCopy {
	readonly id: number;
	readonly power: number;
}

/** For each slot, at most one for each seat, strongest first, whatever the ranks are right now. */
function strongestCopies(state: GameState, content: Content): Map<SlotId, RankedCopy[]> {
	const ranked = new Map<SlotId, RankedCopy[]>(SLOTS.map((slot) => [slot, []]));
	for (const copy of state.permanent.inventory) {
		const item = content.items.get(copy.itemId);
		if (item) ranked.get(item.slot)!.push({ id: copy.id, power: copyPower(copy, content) });
	}
	for (const [slot, copies] of ranked) {
		ranked.set(slot, copies.sort((a, b) => b.power - a.power).slice(0, SEATS.length));
	}
	return ranked;
}

/** Null when every copy might still be useful. */
function spareUseless(state: GameState, rules: Rules): GameState | null {
	const { content } = rules;
	const needed = neededIds(state, content);
	const strongest = strongestCopies(state, content);
	const pinnedItems = pinnedItemIds(state);
	const useless = state.permanent.inventory.filter((copy) => {
		const item = content.items.get(copy.itemId);
		// There is no rarity after gold to exchange them for.
		if (!item || item.rarity === 'gold' || copy.locked || needed.has(copy.id)) return false;
		// Spares only pay for normal items, so a copy from a Tour would be lost for good.
		if (item.seasonId !== undefined) return false;
		// Three of them could still raise the item that the player chose.
		if (pinnedItems.has(item.id)) return false;
		const weakest = strongest.get(item.slot)![SEATS.length - 1];
		// Wear doesn't count here. Otherwise the inventory would grow by a third for a tiny bonus.
		const potential = powerOf(RARITIES.indexOf(item.rarity), MAX_STARS, 1);
		return weakest !== undefined && potential <= weakest.power;
	});
	return useless.length > 0 ? moveToSpares(state, content, useless) : null;
}

/** Items that a pinned slot holds below the last star. */
function pinnedItemIds({ permanent }: GameState): Set<string> {
	const pinned = new Set(
		SEATS.flatMap((seat) =>
			SLOTS.flatMap((slot) => {
				const equipped = permanent.loadouts[seat][slot];
				return equipped?.pinned ? [equipped.copyId] : [];
			}),
		),
	);
	return new Set(
		permanent.inventory.flatMap(({ id, itemId, stars }) =>
			pinned.has(id) && stars < MAX_STARS ? [itemId] : [],
		),
	);
}

/** They wait for the player to choose an item, however many come in. */
function moveToSpares(state: GameState, content: Content, copies: readonly OwnedCopy[]): GameState {
	const { permanent } = state;
	const spares = { ...permanent.spares };
	for (const copy of copies) {
		const { rarity } = content.items.get(copy.itemId)!;
		spares[rarity] = addSpare(spares[rarity], copy);
	}
	const gone = new Set(copies.map(({ id }) => id));
	const inventory = permanent.inventory.filter(({ id }) => !gone.has(id));
	return { ...state, permanent: { ...permanent, inventory, spares } };
}

function addSpare({ count, bestWear, laterWears }: SpareCopies, copy: OwnedCopy): SpareCopies {
	// A copy counts as all the 1-star copies that went into it.
	const newCount = count + COPIES_PER_STAR ** (copy.stars - 1);
	const wears = [bestWear, ...laterWears];
	// A copy with many stars can reach into several groups, and its wear counts in each.
	for (
		let group = Math.floor(count / SPARES_PER_ITEM);
		group * SPARES_PER_ITEM < newCount;
		group++
	) {
		wears[group] = Math.min(wears[group] ?? 1, copy.wear);
	}
	return { count: newCount, bestWear: wears[0]!, laterWears: wears.slice(1) };
}

/** Items that spare copies of a rarity can pay for. Those of a season only come from its Tour. */
export function spareItems(content: Content, rarity: Rarity): string[] {
	const next = RARITIES[RARITIES.indexOf(rarity) + 1];
	return [...content.items.values()]
		.filter((item) => item.rarity === next && item.seasonId === undefined)
		.map(({ id }) => id);
}

/** One for the weakest open slot, or null when content has none. */
function coachItem(state: GameState, content: Content, rarity: Rarity): string | null {
	const open = openSlots(state, content);
	const strongest = strongestCopies(state, content);
	const total = (slot: SlotId) => strongest.get(slot)!.reduce((sum, { power }) => sum + power, 0);
	const rank = (itemId: string) => {
		const { slot } = content.items.get(itemId)!;
		return open.includes(slot) ? total(slot) : Infinity;
	};
	const [best] = spareItems(content, rarity)
		.map((itemId) => ({ itemId, rank: rank(itemId) }))
		.sort((a, b) => (a.rank === b.rank ? 0 : a.rank - b.rank));
	return best?.itemId ?? null;
}

/**
 * The Coach pays for everything he can, so that idle players keep improving. New copies are sorted
 * out first, because the spares among them count too.
 */
export function exchangeAll(state: GameState, rules: Rules): GameState {
	let next = settle(state, rules);
	// Lowest first, because an item he gets can be a spare copy of its own rarity.
	for (const rarity of RARITIES) {
		while (next.permanent.spares[rarity].count >= SPARES_PER_ITEM) {
			const itemId = coachItem(next, rules.content, rarity);
			if (itemId === null) break;
			next = settle(exchange(next, rules, rarity, itemId), rules);
		}
	}
	return next;
}

/** Only for an item from `spareItems`, with enough spare copies. */
export function exchange(
	state: GameState,
	{ emit }: Rules,
	rarity: Rarity,
	itemId: string,
): GameState {
	const { permanent } = state;
	const { count, bestWear, laterWears } = permanent.spares[rarity];
	const copy: OwnedCopy = {
		id: permanent.nextCopyId,
		itemId,
		stars: 1,
		wear: bestWear,
		origin: { kind: 'spares' },
		locked: false,
	};
	emit({ type: 'sparesExchanged', rarity, copy });
	return {
		...state,
		permanent: {
			...permanent,
			inventory: [...permanent.inventory, copy],
			nextCopyId: permanent.nextCopyId + 1,
			spares: {
				...permanent.spares,
				[rarity]: {
					count: count - SPARES_PER_ITEM,
					bestWear: laterWears[0] ?? 1,
					laterWears: laterWears.slice(1),
				},
			},
		},
	};
}
