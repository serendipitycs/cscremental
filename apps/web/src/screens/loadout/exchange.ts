import { SPARES_PER_ITEM } from '@cscremental/sim';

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
