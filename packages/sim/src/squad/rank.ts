import type { Content } from '@cscremental/content';
import { copyPower, openSlots } from '../items/index.ts';
import { RANKS, type Rank } from '../recruits/index.ts';
import { RARITIES, type GameState, type OwnedCopy, type SlotId } from '../state.ts';

/** Copy ids that a seat already uses. */
function equippedIds({ permanent }: GameState): Set<number> {
	return new Set(
		Object.values(permanent.loadouts).flatMap((loadout) =>
			Object.values(loadout).flatMap((equipped) => (equipped ? [equipped.copyId] : [])),
		),
	);
}

/** The strongest unused copy for a slot, or null when every copy is worn. */
export function unusedCopy(state: GameState, content: Content, slot: SlotId): OwnedCopy | null {
	const taken = equippedIds(state);
	let best: OwnedCopy | null = null;
	let bestPower = 0;
	for (const copy of state.permanent.inventory) {
		if (taken.has(copy.id) || content.items.get(copy.itemId)?.slot !== slot) continue;
		const power = copyPower(copy, content);
		if (
			!best ||
			power > bestPower ||
			(power === bestPower &&
				(copy.wear < best.wear || (copy.wear === best.wear && copy.id < best.id)))
		) {
			best = copy;
			bestPower = power;
		}
	}
	return best;
}

/** One unused copy per open slot, which is the squad's shared loadout. */
export function squadLoadout(state: GameState, content: Content): readonly (OwnedCopy | null)[] {
	return openSlots(state, content).map((slot) => unusedCopy(state, content, slot));
}

/**
 * The squad's rank, from the average rarity of its unused copies. Empty slots count as blue, as in
 * the design's model.
 */
export function squadRankIndex(state: GameState, content: Content): number {
	const copies = squadLoadout(state, content);
	if (copies.length === 0) return 0;
	const sum = copies.reduce((total, copy) => {
		const rarity = copy && content.items.get(copy.itemId)?.rarity;
		return total + (rarity ? RARITIES.indexOf(rarity) : 0);
	}, 0);
	return Math.min(RARITIES.length - 1, Math.max(0, Math.round(sum / copies.length)));
}

export function squadRank(state: GameState, content: Content): Rank {
	return RANKS[squadRankIndex(state, content)] ?? RANKS[0];
}
