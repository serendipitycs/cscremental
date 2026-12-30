import type { RangeState } from '@cscremental/sim';
import type { SoundName } from './recipes.ts';

type Reload = Pick<RangeState, 'ammo' | 'reloadTicksLeft'>;

/** The gun is closed when the reload ends, so these parts start a little before that. */
const PARTS = [
	{ ticksLeft: 8, name: 'magazineIn' },
	{ ticksLeft: 3, name: 'ready' },
] as const;

/** The parts of a reload that begin between two states. The simulation has no events for them. */
export function reloadSounds(before: Reload, after: Reload): SoundName[] {
	if (before.reloadTicksLeft === null) {
		if (after.reloadTicksLeft === null) return [];
		return before.ammo === 0 ? ['empty', 'magazineOut'] : ['magazineOut'];
	}
	const { reloadTicksLeft } = before;
	// Buying Auto-Reload ends a reload at once. Then only the last part still makes sense.
	if (after.reloadTicksLeft === null) return reloadTicksLeft > PARTS[1].ticksLeft ? ['ready'] : [];
	const left = after.reloadTicksLeft;
	const begun = PARTS.filter(({ ticksLeft }) => left <= ticksLeft && reloadTicksLeft > ticksLeft);
	return begun.map(({ name }) => name);
}
