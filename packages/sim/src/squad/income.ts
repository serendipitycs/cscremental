import type { Content } from '@cscremental/content';
import { keepLatest } from '../latest.ts';
import { num, type Num } from '../num.ts';
import type { GameState } from '../state.ts';
import { CASES_PER_RANK, INCOME_PER_RANK } from './numbers.ts';
import { squadRankIndex } from './rank.ts';

/** Extra team income from a squad on prize money, or 1. */
export const squadIncomeMultiplier = keepLatest(
	(state, content) => [
		content,
		state.run.squad,
		state.permanent.inventory,
		state.permanent.loadouts,
		state.permanent.treeLevels,
	],
	(state, content): Num => {
		const { squad } = state.run;
		if (!squad || squad.job !== 'prizeMoney') return num(1);
		return num(1 + INCOME_PER_RANK * (squadRankIndex(state, content) + 1));
	},
);

/** Cases a scouting squad brings this run, from its rank. */
export function squadCaseCount(state: GameState, content: Content): number {
	return CASES_PER_RANK[squadRankIndex(state, content)] ?? 1;
}
