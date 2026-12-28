import { SEATS, type GameState } from '@cscremental/sim';

export function trainingLevels({ run }: GameState): number[] {
	return SEATS.map((seat) => run.recruits[seat]?.trainingLevel ?? 0);
}

/** Levels in this run, including the free ones that come with a new team and with being placed. */
export function countLevels(state: GameState): number {
	const { upgradeLevels, sourceLevels } = state.run;
	return [
		...Object.values(upgradeLevels),
		...Object.values(sourceLevels),
		...trainingLevels(state),
	].reduce((sum, level) => sum + level, 0);
}

/** Levels and cases bought in this run, and cups entered. */
export function countPurchases(state: GameState): number {
	const { casesBought, cupsWon, activeCup } = state.run;
	return countLevels(state) + casesBought + cupsWon + (activeCup ? 1 : 0);
}
