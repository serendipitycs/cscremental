import type { Content } from '@cscremental/content';
import { FAVOURITE_BONUS, RANKS, type Rank, type SlotId } from '@cscremental/sim';
import { SLOT_NAMES } from '../loadout/names.ts';

const BONUS_PERCENT = Math.round(FAVOURITE_BONUS * 100);

export function FavouriteSlot({ slot, locked = false }: { slot: SlotId; locked?: boolean }) {
	return (
		<p className="recruit-slot">
			<span className="muted">Favourite slot</span>{' '}
			<span className="recruit-slot-name">
				{SLOT_NAMES[slot]}
				{locked && <span className="muted">, still locked</span>}
			</span>
			<span className="muted"> · items there count {BONUS_PERCENT}% more</span>
		</p>
	);
}

/** What this rank lets the recruit use at full strength. */
export function RankItems({ rank }: { rank: Rank }) {
	return (
		<p className="recruit-rank-items muted">
			Uses {rank.rarity} items at full strength
			{rank.id !== RANKS.at(-1)?.id && `. Stronger ones count as ${rank.rarity} for now`}
		</p>
	);
}

/** Shows nothing for a trait that was removed from the game. */
export function TraitText({ traitId, content }: { traitId: string; content: Content }) {
	const trait = content.traits.get(traitId);
	if (!trait) return null;
	return (
		<p className="recruit-trait">
			<strong>{trait.name}</strong> <span className="muted">{trait.description}</span>
		</p>
	);
}
