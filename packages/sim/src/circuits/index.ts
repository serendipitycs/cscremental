import type { Content } from '@cscremental/content';
import type { NextCup } from '../cups/index.ts';
import { num, type Num } from '../num.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import type { GameState } from '../state.ts';

export type CircuitCommand = {
	readonly type: 'buySource';
	/** The circuit that opened the source. */
	readonly circuit: number;
	/** `max` buys as many as the player can afford. */
	readonly levels: number | 'max';
};

/**
 * Missing: everything after the first Championship. That is `i3`. On `circuitWon` it moves the team
 * to the next circuit, and on `rankReached` it places the team again. Nobody is signed yet on
 * `ascended`, so it places a new team once all five are signed and equipped.
 */
export const circuitRules: FeatureRules<CircuitCommand> = {
	commands: { buySource: notBuilt },
};

/** Missing: always null. The next cup of an endless circuit, which `nextCup` continues with. */
export function circuitCup(state: GameState, content: Content): NextCup | null {
	void state;
	void content;
	return null;
}

/** The highest circuit finished in this run, or 0. Missing: circuits skipped by placement. */
export function completedCircuit({ run }: GameState, content: Content): number {
	if (run.circuit > 1) return run.circuit - 1;
	return content.cups.size > 0 && run.cupsWon >= content.cups.size ? 1 : 0;
}

/** Missing: always empty. The circuits whose income source can be bought, oldest first. */
export function openSources(state: GameState, content: Content): number[] {
	void state;
	void content;
	return [];
}

/** Missing: always null. What the next levels of a source cost, or null when it isn't open. */
export function sourcePrice(
	state: GameState,
	content: Content,
	circuit: number,
	levels = 1,
): Num | null {
	void state;
	void content;
	void circuit;
	void levels;
	return null;
}

/**
 * Missing: always 1. What the endless circuits multiply team income by, including the circuits that
 * placement skipped. `cupMultiplier` covers the cups in content.
 */
export function circuitMultiplier(state: GameState, content: Content): Num {
	void state;
	void content;
	return num(1);
}

/** Missing: always 0. Money per second from all sources, from their levels only. */
export function sourceIncome(state: GameState, content: Content): Num {
	void state;
	void content;
	return num(0);
}
