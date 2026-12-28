import type { Content, Item, Rarity } from '@cscremental/content';
import { RARITIES, SPARES_PER_ITEM } from '@cscremental/sim';

export interface SpareProgress {
	/** How many items the player can choose now. */
	readonly ready: number;
	/** Copies towards the one after those. */
	readonly rest: number;
}

export const spareProgress = (count: number): SpareProgress => ({
	ready: Math.floor(count / SPARES_PER_ITEM),
	rest: count % SPARES_PER_ITEM,
});

/** What spare copies of a rarity can become. Items of a season only come from its Tour. */
export function exchangeItems(content: Content, rarity: Rarity): Item[] {
	const next = RARITIES[RARITIES.indexOf(rarity) + 1];
	return [...content.items.values()].filter(
		(item) => item.rarity === next && item.seasonId === undefined,
	);
}
