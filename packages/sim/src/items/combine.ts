import type { Content, Rarity } from '@cscremental/content';
import type { Rules } from '../rules.ts';
import {
	RARITIES,
	SEATS,
	SLOTS,
	type GameState,
	type OwnedCopy,
	type SlotId,
	type Stars,
} from '../state.ts';
import { openSlots } from './index.ts';
import { equippedIds, equipSeats } from './equip.ts';
import { COPIES_PER_STAR, MAX_STARS, SPARES_PER_ITEM } from './numbers.ts';
import { copyPower, powerOf } from './power.ts';

/**
 * What the Coach does with new copies: he fills the seats, combines what is left, puts useless
 * copies with the spares and fills the seats again. Locked and equipped copies are never used up.
 */
export function settle(state: GameState, rules: Rules): GameState {
	let next = equipSeats(state, rules.content, SEATS);
	for (;;) {
		const changed = combineOne(next, rules) ?? spareOne(next, rules);
		if (!changed) return equipSeats(next, rules.content, SEATS);
		next = changed;
	}
}

/** The first copy gains the star and the best wear of all, and the others are used up. */
export function combine(
	state: GameState,
	{ emit }: Rules,
	target: OwnedCopy,
	usedUp: readonly OwnedCopy[],
): GameState {
	const copy: OwnedCopy = {
		...target,
		stars: (target.stars + 1) as Stars,
		wear: Math.min(target.wear, ...usedUp.map(({ wear }) => wear)),
	};
	const gone = new Set(usedUp.map(({ id }) => id));
	const inventory = state.permanent.inventory
		.filter(({ id }) => !gone.has(id))
		.map((owned) => (owned.id === copy.id ? copy : owned));
	emit({ type: 'copyUpgraded', copy });
	return { ...state, permanent: { ...state.permanent, inventory } };
}

/** Null when nothing can be combined without using up a copy that is needed. */
function combineOne(state: GameState, rules: Rules): GameState | null {
	const needed = neededIds(state, rules.content);
	const stacks = new Map<string, OwnedCopy[]>();
	for (const copy of state.permanent.inventory) {
		if (copy.locked || copy.stars >= MAX_STARS || !rules.content.items.has(copy.itemId)) continue;
		const key = `${copy.itemId}/${copy.stars}`;
		stacks.set(key, [...(stacks.get(key) ?? []), copy]);
	}

	for (const stack of stacks.values()) {
		stack.sort((a, b) => a.wear - b.wear);
		const inUse = stack.filter(({ id }) => needed.has(id));
		const loose = stack.filter(({ id }) => !needed.has(id));
		// A copy in use can gain the star where it is, but it can't be used up.
		if (loose.length < COPIES_PER_STAR - Math.min(inUse.length, 1)) continue;
		const best = stack[0]!;
		const target = inUse.length === 0 || inUse.includes(best) ? best : inUse.at(-1)!;
		// The best wear always moves up a star. The rest are the worst ones.
		const usedUp = target === best ? [] : [best];
		usedUp.push(...loose.slice(usedUp.length - (COPIES_PER_STAR - 1)));
		return combine(state, rules, target, usedUp);
	}
	return null;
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
function spareOne(state: GameState, rules: Rules): GameState | null {
	const { content } = rules;
	const needed = neededIds(state, content);
	const strongest = strongestCopies(state, content);
	const pinnedItems = pinnedItemIds(state);
	const spare = state.permanent.inventory.find((copy) => {
		const item = content.items.get(copy.itemId);
		// There is no rarity after gold to exchange them for.
		if (!item || item.rarity === 'gold' || copy.locked || needed.has(copy.id)) return false;
		// Three of them could still raise the item that the player chose.
		if (pinnedItems.has(item.id)) return false;
		const weakest = strongest.get(item.slot)![SEATS.length - 1];
		// Wear doesn't count here. Otherwise the inventory would grow by a third for a tiny bonus.
		const potential = powerOf(RARITIES.indexOf(item.rarity), MAX_STARS, 1);
		return weakest !== undefined && potential <= weakest.power;
	});
	return spare ? addSpare(state, rules, spare) : null;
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
function addSpare(state: GameState, rules: Rules, copy: OwnedCopy): GameState {
	const { rarity } = rules.content.items.get(copy.itemId)!;
	const { permanent } = state;
	const { count, bestWear, laterWears } = permanent.spares[rarity];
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
	const added = { count: newCount, bestWear: wears[0]!, laterWears: wears.slice(1) };
	return {
		...state,
		permanent: {
			...permanent,
			inventory: permanent.inventory.filter(({ id }) => id !== copy.id),
			spares: { ...permanent.spares, [rarity]: added },
		},
	};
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

/** The Coach pays for everything he can, so that idle players keep improving. */
export function exchangeAll(state: GameState, rules: Rules): GameState {
	let next = state;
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
