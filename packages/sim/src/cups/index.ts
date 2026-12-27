import type { Content } from '@cscremental/content';
import { num, type Num } from '../num.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import { countOf, type GameState, type SeatId } from '../state.ts';

export type CupCommand = { readonly type: 'enterCup' };

export type CupEvent =
	| {
			readonly type: 'cupWon';
			/** The content id, or null for a cup of the endless circuits. */
			readonly cupId: string | null;
			readonly circuit: number;
	  }
	/** Follows `cupWon` when that was the last cup of its circuit. */
	| { readonly type: 'circuitWon'; readonly circuit: number; readonly isNewBest: boolean };

export interface NextCup {
	/** The content id, or null for a cup of the endless circuits. */
	readonly cupId: string | null;
	readonly circuit: number;
	/** With every discount. */
	readonly fee: Num;
	readonly ticks: number;
	readonly recruitsNeeded: number;
	/** True if it only advances while the player shoots. */
	readonly needsPlayer: boolean;
}

/**
 * Missing: entering, timing and winning cups. That is `r3`, which also emits both events and raises
 * `bestCircuit`. `circuits/` reacts to `circuitWon` and moves the team on.
 */
export const cupRules: FeatureRules<CupCommand> = {
	commands: { enterCup: notBuilt },
};

/**
 * Missing: always null. The cup that is running or can be entered next, or null when there is none.
 * After the cups in content, it continues with `circuitCup`.
 */
export function nextCup(state: GameState, content: Content): NextCup | null {
	void state;
	void content;
	return null;
}

/**
 * Missing: always 1. What the cups in content multiply team income by. All of them count as won when
 * `startCircuit` is above 1. `circuitMultiplier` covers the endless circuits.
 */
export function cupMultiplier(state: GameState, content: Content): Num {
	void state;
	void content;
	return num(1);
}

/** True once a recruit can be signed for the seat. After the first ascension, all are open. */
export function isSeatOpen(state: GameState, content: Content, seat: SeatId): boolean {
	const opensAfter = content.seats.get(seat)?.opensAfter;
	if (!opensAfter || state.permanent.ascensions > 0) return true;
	if (opensAfter.kind === 'aimUpgrade') {
		return countOf(state.run.upgradeLevels, opensAfter.aimUpgradeId) > 0;
	}
	return [...content.cups.keys()].indexOf(opensAfter.cupId) < state.run.cupsWon;
}
