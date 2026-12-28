/**
 * Extra cases from aiming after the first ascension, at full Focus and as a share of the others. The
 * tree raises it with the `rangeCases` stat. Nothing may go above the limit.
 */
export const RANGE_CASES = { start: 0.2, limit: 0.3 } as const;

/**
 * Entry fees rise this much with each circuit after the Championship, and case prices with them. The
 * endless circuits must use the same number.
 */
export const CIRCUIT_FEE_GROWTH = 16;

/**
 * After the first run, the shop gets one new case each time this much of the run has been played.
 * Without this, a quick series of short runs would give far more cases than playing on.
 */
export const RESTOCK_SECONDS = 70;
