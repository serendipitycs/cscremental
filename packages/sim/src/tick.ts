import type { Content } from '@cscremental/content';
import type { GameState } from './state.ts';
import { computeStats } from './stats.ts';

export const TICKS_PER_SECOND = 10;

/** Advances by whole ticks. The host turns real time into ticks, so the simulation has no clock. */
export function advance(state: GameState, content: Content, ticks: number): GameState {
	if (!Number.isSafeInteger(ticks) || ticks < 0) throw new RangeError(`Invalid ticks: ${ticks}`);

	const incomePerTick = computeStats(state, content).passiveIncome.div(TICKS_PER_SECOND);
	let money = state.run.money;
	// Adding tick by tick keeps one call of n ticks identical to n calls of one tick.
	for (let tick = 0; tick < ticks; tick++) money = money.add(incomePerTick);

	return { ...state, run: { ...state.run, tick: state.run.tick + ticks, money } };
}
