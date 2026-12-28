import type { SlotId } from '../state.ts';

/** The slots every seat has from the start. The tree opens the others. */
export const START_SLOTS: readonly SlotId[] = ['sidearm', 'primary'];

export const MAX_STARS = 5;
/** What a blue copy with 1 star adds to the multiplier of 1. */
export const BASE_BONUS = 0.25;
/** Each star multiplies the bonus by this. */
export const STAR_STEP = 2;
/** Each rarity multiplies the bonus by this, so one rarity is worth two stars. */
export const RARITY_STEP = 4;
/** What perfect wear adds. It must stay below the smallest star step, which is 20%. */
export const WEAR_BONUS = 0.1;
/** How much more an item counts in its recruit's favourite slot. */
export const FAVOURITE_BONUS = 0.2;

/** Copies of one item and star that make one with the next star. */
export const COPIES_PER_STAR = 3;
/** Copies of one rarity that pay for one item of the next. */
export const SPARES_PER_ITEM = 30;
