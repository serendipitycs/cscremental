import type { Content } from '@cscremental/content';
import { FAVOURITE_BONUS, RANKS, type Rank, type SlotId } from '@cscremental/sim';

const SLOT_NAMES: Readonly<Record<SlotId, string>> = {
	sidearm: 'Sidearm',
	primary: 'Primary',
	gloves: 'Gloves',
	blade: 'Blade',
	emblem: 'Emblem',
};

const BONUS_PERCENT = Math.round(FAVOURITE_BONUS * 100);

export function FavouriteSlot({ slot }: { slot: SlotId }) {
	return (
		<p className="recruit-slot">
			<span className="muted">Favourite slot</span> {SLOT_NAMES[slot]}
			<span className="muted"> · items there count {BONUS_PERCENT}% more</span>
		</p>
	);
}

/** What this rank lets the recruit use at full strength. */
export function RankItems({ rank }: { rank: Rank }) {
	return (
		<p className="recruit-rank-items muted">
			Uses {rank.rarity} items at full strength
			{rank.id !== RANKS.at(-1)?.id && '. Stronger ones work like that until the next rank'}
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
