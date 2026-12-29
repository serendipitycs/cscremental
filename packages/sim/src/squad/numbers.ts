/** Recruits in the second squad. */
export const SQUAD_SIZE = 5;

/** Team income gained for each squad rank, from 1. Rank 5 is the most, at 25%. */
export const INCOME_PER_RANK = 0.05;

/**
 * Extra cases for each squad rank, lowest first. Rank 0 is a Rookie with only blue copies, rank 4 is
 * a Legend with gold ones.
 */
export const CASES_PER_RANK = [1, 1, 2, 2, 3] as const;
