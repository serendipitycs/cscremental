import type { GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { RESTOCK_SECONDS } from './numbers.ts';

/**
 * How many more cases can be bought right now, over all kinds of case, or null in the first run,
 * which has no limit. What isn't bought stays until the run ends. Free cases don't come from here.
 */
export function caseStock({ run, permanent }: GameState): number | null {
	if (permanent.ascensions === 0) return null;
	return Math.max(0, delivered(run.tick) - run.casesBought);
}

/** Time to play until there is one more to buy, or null in the first run. */
export function ticksUntilRestock({ run, permanent }: GameState): number | null {
	if (permanent.ascensions === 0) return null;
	// A save from before this limit can have bought more than was delivered.
	const next = Math.max(delivered(run.tick), run.casesBought) + 1;
	return next * RESTOCK_SECONDS * TICKS_PER_SECOND - run.tick;
}

/** Only time played moves the tick on, so a closed game delivers nothing. */
function delivered(tick: number): number {
	return Math.floor(tick / (RESTOCK_SECONDS * TICKS_PER_SECOND));
}
