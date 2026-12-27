import type { Case, Content } from '@cscremental/content';
import type { Num } from '../num.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import type { GameState, OwnedCopy } from '../state.ts';

export { RANGE_CASES } from './numbers.ts';

export type CaseCommand =
	/** Adds to `unopenedCases`. */
	| { readonly type: 'buyCases'; readonly caseId: string; readonly count: number }
	/** More than one at a time needs the `bulkOpening` unlock. */
	| { readonly type: 'openCases'; readonly caseId: string; readonly count: number };

export type CaseEvent =
	| {
			readonly type: 'casesOpened';
			readonly caseId: string;
			/** As they dropped, in order. Items may combine them right after. */
			readonly copies: readonly OwnedCopy[];
	  }
	| {
			readonly type: 'freeCase';
			readonly caseId: string;
			readonly reason: 'cup' | 'newBestCircuit' | 'range';
	  };

/** Missing: buying, opening and free cases for `cupWon`, `circuitWon` and aiming. That is `i1`. */
export const caseRules: FeatureRules<CaseCommand> = {
	commands: { buyCases: notBuilt, openCases: notBuilt },
};

/** Missing: always null. The price of the next cases, or null while they aren't on sale. */
export function casePrice(
	state: GameState,
	content: Content,
	caseId: string,
	count = 1,
): Num | null {
	void state;
	void content;
	void caseId;
	void count;
	return null;
}

export interface DropChance {
	readonly itemId: string;
	/** From 0 to 1. */
	readonly chance: number;
}

/** Missing: the `caseLuck` stat. The odds to show and to roll with. */
export function dropChances(state: GameState, content: Content, { drops }: Case): DropChance[] {
	void state;
	void content;
	const total = drops.reduce((sum, { weight }) => sum + weight, 0);
	return drops.map(({ itemId, weight }) => ({ itemId, chance: weight / total }));
}
