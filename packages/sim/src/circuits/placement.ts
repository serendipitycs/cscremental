import type { Content } from '@cscremental/content';
import { incomeMultiplier } from '../income.ts';
import type { Num } from '../num.ts';
import { RANKS, rankOf } from '../recruits/index.ts';
import type { Rules } from '../rules.ts';
import { countOf, SEATS, type GameState } from '../state.ts';
import { CIRCUITS, PLACEMENT } from './numbers.ts';
import { startingSources } from './sources.ts';

/** How many circuits further an income multiplier takes a team, as a fraction. */
export function circuitsGained(multiplier: Num): number {
	const { feeGrowth, incomeGrowth, incomeMultiplier } = CIRCUITS;
	return multiplier.log10() / Math.log10(feeGrowth / (incomeGrowth * incomeMultiplier));
}

/**
 * The circuit in which the team would be placed now, by the items it can use and the tree. It is 1
 * for a team that is too weak to skip the first cups, or that isn't complete.
 */
export function placementCircuit(state: GameState, content: Content): number {
	const ranks = SEATS.map((seat) => {
		const recruit = state.run.recruits[seat];
		return recruit && rankOf(recruit.caliber);
	});
	if (ranks.includes(null)) return 1;

	// The tiny addition keeps rounding in `log10` from costing a circuit.
	const power = Math.floor(circuitsGained(incomeMultiplier(state, content)) + 1e-9);
	if (power < PLACEMENT.minPower) return 1;
	const isTopTeam = ranks.every((rank) => rank === RANKS.at(-1));
	// A team without any power matches Circuit 2, the first with prices that follow the formula.
	return Math.max(2, 2 + power - (isTopTeam ? PLACEMENT.topRank : PLACEMENT.climbing));
}

/**
 * Moves the team up to where it belongs, if that is further than where it is. It keeps its money and
 * sources, although they are worth little up there.
 */
export function placeTeam(state: GameState, { content, emit }: Rules): GameState {
	const { run } = state;
	const circuit = placementCircuit(state, content);
	if (circuit <= run.circuit) return state;

	const sourceLevels = { ...run.sourceLevels };
	for (const [source, level] of startingSources(circuit)) {
		sourceLevels[source] = Math.max(level, countOf(sourceLevels, String(source)));
	}
	emit({ type: 'teamPlaced', from: run.circuit, circuit });
	return {
		...state,
		run: {
			...run,
			circuit,
			startCircuit: circuit,
			circuitStartTick: run.tick,
			sourceLevels,
			// A running cup belongs to the old circuit, and its time would count for the new one.
			activeCup: null,
		},
	};
}
