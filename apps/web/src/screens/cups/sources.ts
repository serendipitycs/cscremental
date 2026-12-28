import type { Content } from '@cscremental/content';
import {
	affordableSourceLevels,
	countOf,
	openSources,
	sourcePrice,
	teamIncome,
	type GameState,
	type Num,
} from '@cscremental/sim';
import type { TrainingAmount } from './training.ts';

export interface SourceOffer {
	readonly levels: number;
	readonly price: Num;
	/** What the levels add to team income per second. */
	readonly gain: Num;
}

/** Null when that source isn't for sale. `max` offers one level when the player can't afford any. */
export function sourceOffer(
	state: GameState,
	content: Content,
	circuit: number,
	amount: TrainingAmount,
): SourceOffer | null {
	if (!openSources(state, content).includes(circuit)) return null;
	const levels =
		amount === 'max'
			? Math.max(1, affordableSourceLevels(state, content, circuit))
			: Number(amount);
	const price = sourcePrice(state, content, circuit, levels);
	if (!price) return null;

	const level = countOf(state.run.sourceLevels, String(circuit)) + levels;
	const sourceLevels = { ...state.run.sourceLevels, [circuit]: level };
	const after = teamIncome({ ...state, run: { ...state.run, sourceLevels } }, content);
	return { levels, price, gain: after.sub(teamIncome(state, content)) };
}
