import { SEATS, type GameState } from '@cscremental/sim';

export function trainingLevels({ run }: GameState): number[] {
	return SEATS.map((seat) => run.recruits[seat]?.trainingLevel ?? 0);
}

/**
 * Levels in this run, including the free ones that come with being placed. Training counts only in the
 * first run. Later the Coach goes on training for almost nothing, whether or not there's more to buy.
 */
export function countLevels(state: GameState): number {
	const { upgradeLevels, sourceLevels } = state.run;
	return [
		...Object.values(upgradeLevels),
		...Object.values(sourceLevels),
		...(state.permanent.ascensions === 0 ? trainingLevels(state) : []),
	].reduce((sum, level) => sum + level, 0);
}

/** Levels and cases bought in this run, and cups entered. */
export function countPurchases(state: GameState): number {
	const { casesBought, cupsWon, activeCup } = state.run;
	return countLevels(state) + casesBought + cupsWon + (activeCup ? 1 : 0);
}
