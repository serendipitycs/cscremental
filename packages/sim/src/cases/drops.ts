import type { Case, Content } from '@cscremental/content';
import { modifiedNumber } from '../modifiers.ts';
import { rollWeighted } from '../rng.ts';
import {
	RARITIES,
	rollCopy,
	type GameState,
	type OwnedCopy,
	type PermanentState,
} from '../state.ts';

export interface DropChance {
	readonly itemId: string;
	/** From 0 to 1. */
	readonly chance: number;
}

/**
 * The odds to show and to roll with. `caseLuck` multiplies the chance of everything rarer than the
 * most common rarity in the case, which gives up its own share for that.
 */
export function dropChances(state: GameState, content: Content, { drops }: Case): DropChance[] {
	const rarityOf = (itemId: string) => {
		const item = content.items.get(itemId);
		return item ? RARITIES.indexOf(item.rarity) : 0;
	};
	const lowest = Math.min(...drops.map(({ itemId }) => rarityOf(itemId)));
	const isRare = (itemId: string) => rarityOf(itemId) > lowest;

	const total = drops.reduce((sum, { weight }) => sum + weight, 0);
	const rare = drops.reduce((sum, { itemId, weight }) => sum + (isRare(itemId) ? weight : 0), 0);
	const luck = modifiedNumber(state, content, 'caseLuck', 1);
	const rareScale = rare > 0 ? Math.min(luck, total / rare) : 1;
	// Rounding could otherwise leave it just below 0 when the rarer drops take everything.
	const commonScale = Math.max(0, total - rare * rareScale) / (total - rare);

	return drops.map(({ itemId, weight }) => ({
		itemId,
		chance: (weight * (isRare(itemId) ? rareScale : commonScale)) / total,
	}));
}

/**
 * Rolls an item and then its wear for each case. The new copies are the last in the inventory. They
 * are added all at once, because copying the inventory for each one makes thousands of cases slow.
 */
export function dropCopies(
	state: GameState,
	content: Content,
	lootCase: Case,
	count: number,
): PermanentState {
	const entries = dropChances(state, content, lootCase).map(({ itemId, chance }) => ({
		itemId,
		weight: chance,
	}));
	const { permanent } = state;
	const origin = { kind: 'case', caseId: lootCase.id } as const;
	const copies: OwnedCopy[] = [];
	let { rng } = permanent;
	for (let opened = 0; opened < count; opened++) {
		const item = rollWeighted(rng, entries);
		const id = permanent.nextCopyId + opened;
		const copy = rollCopy(item.rng, { id, itemId: item.value.itemId, origin });
		copies.push(copy.value);
		rng = copy.rng;
	}
	return {
		...permanent,
		rng,
		inventory: permanent.inventory.concat(copies),
		nextCopyId: permanent.nextCopyId + count,
	};
}
