import { SEATS, type GameState } from '@cscremental/sim';

/**
 * Focus raises team income, so it means nothing to a player who has no team yet. The bar already
 * fills before that, but no screen mentions it until this is true.
 */
export function isFocusUnlocked({ run, permanent }: GameState): boolean {
	return permanent.ascensions > 0 || SEATS.some((seat) => run.recruits[seat] !== null);
}
