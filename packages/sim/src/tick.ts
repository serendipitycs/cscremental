import type { Content } from '@cscremental/content';
import { createEngine, FEATURES } from './engine.ts';
import type { GameEvent } from './events.ts';
import { incomePerSecond } from './income.ts';
import type { GameState } from './state.ts';
import { TICKS_PER_SECOND } from './time.ts';

export interface AdvanceResult {
	readonly state: GameState;
	readonly events: readonly GameEvent[];
}

/**
 * Advances by whole ticks. The host turns real time into ticks, so the simulation has no clock.
 * Every tick runs in full, so one call of n ticks gives the same result as n calls of one tick.
 */
export function advance(state: GameState, content: Content, ticks: number): AdvanceResult {
	if (!Number.isSafeInteger(ticks) || ticks < 0) throw new RangeError(`Invalid ticks: ${ticks}`);

	const { rules, events, deliver } = createEngine(content);
	let next = state;
	for (let tick = 0; tick < ticks; tick++) {
		next = payIncome(next, content);
		for (const { onTick } of FEATURES) {
			if (onTick) next = deliver(onTick(next, rules));
		}
		next = {
			...next,
			run: { ...next.run, tick: next.run.tick + 1 },
			session: { ...next.session, idleTicks: next.session.idleTicks + 1 },
		};
	}
	return { state: next, events };
}

function payIncome(state: GameState, content: Content): GameState {
	const { team, focus } = incomePerSecond(state, content);
	const money = state.run.money.add(team.add(focus).div(TICKS_PER_SECOND));
	return { ...state, run: { ...state.run, money } };
}
