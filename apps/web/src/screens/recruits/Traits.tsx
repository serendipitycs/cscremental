import type { Content } from '@cscremental/content';
import type { SlotId } from '@cscremental/sim';

export function FavouriteSlot({ slot }: { slot: SlotId }) {
	return (
		<p className="recruit-slot">
			<span className="muted">Favourite slot</span> {slot}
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
