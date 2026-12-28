import type { Content } from '@cscremental/content';
import { cupTicks, nextCup } from '../cups/index.ts';
import type { Num } from '../num.ts';
import type { Rules } from '../rules.ts';
import { SEATS, type GameState } from '../state.ts';
import { TOURS } from './numbers.ts';
import { currentSeason } from './schedule.ts';

export interface NextTourCup {
	readonly seasonId: string;
	/** A share of the fee for the next normal cup, with every discount. */
	readonly fee: Num;
	readonly ticks: number;
}

export interface RunningTourCup {
	/** The season that the win counts for. It may have ended since the cup was entered. */
	readonly seasonId: string;
	readonly elapsedTicks: number;
	readonly ticks: number;
}

/**
 * The Tour cup to enter now or after the running one, or null between seasons. It also needs a full
 * team. Until then the team isn't placed, so the fee would still be that of Circuit 1.
 */
export function nextTourCup(state: GameState, content: Content): NextTourCup | null {
	const season = currentSeason(state, content);
	const cup = nextCup(state, content);
	if (!season || !cup || SEATS.some((seat) => !state.run.recruits[seat])) return null;
	return {
		seasonId: season.id,
		fee: cup.fee.mul(TOURS.cupFeeShare),
		ticks: tourCupTicks(state, content),
	};
}

/** Why the Tour cup can't be entered right now, or null when it can. */
export function tourCupBlocker(
	state: GameState,
	content: Content,
): 'unavailable' | 'locked' | 'too-expensive' | null {
	if (state.run.tourCup) return 'unavailable';
	const cup = nextTourCup(state, content);
	if (!cup) return 'locked';
	return state.run.money.lt(cup.fee) ? 'too-expensive' : null;
}

/** Ascending ends this cup without a win, so warn players before they ascend by hand. */
export function runningTourCup(state: GameState, content: Content): RunningTourCup | null {
	const { tourCup } = state.run;
	return tourCup && { ...tourCup, ticks: tourCupTicks(state, content) };
}

/** Goes on after its season ends. It never emits `cupWon`, which would speed up the run. */
export function playTourCup(state: GameState, { content, emit }: Rules): GameState {
	const { run } = state;
	if (!run.tourCup) return state;
	const { seasonId } = run.tourCup;
	const elapsedTicks = run.tourCup.elapsedTicks + 1;
	if (elapsedTicks < tourCupTicks(state, content)) {
		return { ...state, run: { ...run, tourCup: { seasonId, elapsedTicks } } };
	}
	emit({ type: 'tourCupWon', seasonId });
	return { ...state, run: { ...run, tourCup: null, tourCupsWon: run.tourCupsWon + 1 } };
}

const tourCupTicks = (state: GameState, content: Content) =>
	cupTicks(state, content, TOURS.cupSeconds);
