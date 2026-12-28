import type { Case, Content } from '@cscremental/content';
import { modifiedNumber } from '../modifiers.ts';
import { rollWeighted } from '../rng.ts';
import { addCopy, RARITIES, type GameState, type PermanentState } from '../state.ts';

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

/** Rolls an item and then its wear for each case. The new copies are the last in the inventory. */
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
	let { permanent } = state;
	for (let opened = 0; opened < count; opened++) {
		const roll = rollWeighted(permanent.rng, entries);
		permanent = addCopy({ ...permanent, rng: roll.rng }, roll.value.itemId, {
			kind: 'case',
			caseId: lootCase.id,
		});
	}
	return permanent;
}
