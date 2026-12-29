import type { GameState } from '../state.ts';

/** The job can change until the first cup of the run is won. */
export function canChangeSquadJob({ run }: GameState): boolean {
	return run.squad !== null && run.cupsWon === 0;
}
