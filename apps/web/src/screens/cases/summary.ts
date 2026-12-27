import type { Content, Item, Rarity } from '@cscremental/content';
import { RARITIES, type OwnedCopy } from '@cscremental/sim';
import { rarityRank } from './reveal.ts';
import { wearBand } from './wear.ts';

/** What came out of one or more cases. */
export interface Drops {
	/** As they dropped, in order. Some may already be part of a combined item. */
	readonly copies: readonly OwnedCopy[];
	/** Ids of copies that gained a star because of these drops. */
	readonly upgradedIds: readonly number[];
}

export interface DropStack {
	readonly item: Item;
	readonly count: number;
	readonly bestWear: number;
}

export interface DropSummary {
	/** From blue to gold, including those that didn't drop. */
	readonly totals: readonly { readonly rarity: Rarity; readonly count: number }[];
	/** Everything pink or better, rarest first. */
	readonly rare: readonly DropStack[];
	/** Mint copies that aren't in `rare`. */
	readonly mint: readonly DropStack[];
	/** One copy for each item that gained a star, with its stars now. */
	readonly improved: readonly { readonly item: Item; readonly copy: OwnedCopy }[];
}

/** The rarest drop. Between equals, the one with the least wear. */
export function bestCopy(copies: readonly OwnedCopy[], content: Content): OwnedCopy | undefined {
	const rank = ({ itemId }: OwnedCopy) => rarityRank(content.items.get(itemId)?.rarity ?? 'blue');
	return [...copies].sort((a, b) => rank(b) - rank(a) || a.wear - b.wear)[0];
}

/** `inventory` is the one after the opening, because a combined copy may have been used up since. */
export function summarize(
	{ copies, upgradedIds }: Drops,
	inventory: readonly OwnedCopy[],
	content: Content,
): DropSummary {
	const isRare = ({ rarity }: Item) => rarityRank(rarity) >= rarityRank('pink');
	const stacks = stackByItem(copies, content);
	const mintStacks = stackByItem(
		copies.filter(({ wear }) => wearBand(wear) === 'Mint'),
		content,
	);
	return {
		totals: RARITIES.map((rarity) => ({
			rarity,
			count: stacks
				.filter(({ item }) => item.rarity === rarity)
				.reduce((sum, { count }) => sum + count, 0),
		})),
		rare: stacks.filter(({ item }) => isRare(item)),
		mint: mintStacks.filter(({ item }) => !isRare(item)),
		improved: improvedItems(upgradedIds, inventory, content),
	};
}

function stackByItem(copies: readonly OwnedCopy[], content: Content): DropStack[] {
	const stacks = new Map<string, DropStack>();
	for (const { itemId, wear } of copies) {
		const item = content.items.get(itemId);
		if (!item) continue;
		const stack = stacks.get(itemId) ?? { item, count: 0, bestWear: 1 };
		stacks.set(itemId, {
			item,
			count: stack.count + 1,
			bestWear: Math.min(stack.bestWear, wear),
		});
	}
	return [...stacks.values()].sort(
		(a, b) => rarityRank(b.item.rarity) - rarityRank(a.item.rarity) || a.bestWear - b.bestWear,
	);
}

function improvedItems(
	upgradedIds: readonly number[],
	inventory: readonly OwnedCopy[],
	content: Content,
): DropSummary['improved'] {
	const ids = new Set(upgradedIds);
	const improved = new Map<string, { item: Item; copy: OwnedCopy }>();
	for (const copy of inventory) {
		const item = ids.has(copy.id) ? content.items.get(copy.itemId) : undefined;
		if (!item) continue;
		const known = improved.get(item.id);
		if (!known || copy.stars > known.copy.stars) improved.set(item.id, { item, copy });
	}
	return [...improved.values()].sort(
		(a, b) => rarityRank(b.item.rarity) - rarityRank(a.item.rarity) || b.copy.stars - a.copy.stars,
	);
}
