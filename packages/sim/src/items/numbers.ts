import type { SlotId } from '../state.ts';

/** The slots every seat has from the start. The tree opens the others. */
export const START_SLOTS: readonly SlotId[] = ['sidearm', 'primary'];

/** Copies of one rarity that pay for one item of the next. */
export const SPARES_PER_ITEM = 30;
