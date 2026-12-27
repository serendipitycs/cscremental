import type { Content } from '@cscremental/content';
import type { Command } from './commands.ts';
import type { GameEvent } from './events.ts';
import type { GameState } from './state.ts';

/** Why a command did nothing. */
export type Refusal =
	/** Not in the content, or not owned. */
	| 'unknown-id'
	| 'too-expensive'
	| 'max-level'
	/** Something else must be reached or bought first. */
	| 'locked'
	/** Not possible right now, such as entering a cup while another one runs. */
	| 'unavailable'
	/** The rules for it are still missing. Goes away with the last empty module. */
	| 'not-built';

/** What the rules of a feature can use besides the state. */
export interface Rules {
	readonly content: Content;
	/** Tells the other features and the screens that something happened. */
	readonly emit: (event: GameEvent) => void;
	/** Does what a player could do. The Coach plays this way, so he never gets special prices. */
	readonly apply: (state: GameState, command: Command) => GameState | Refusal;
}

/**
 * The rules of one feature. `engine.ts` calls them, so features never call each other's rules. They
 * react to events instead, and read each other through exported functions such as `teamIncome`.
 */
export interface FeatureRules<C extends { readonly type: string }> {
	/** Return the new state, or the reason for doing nothing. */
	readonly commands: {
		readonly [T in C['type']]: (
			state: GameState,
			command: Extract<C, { readonly type: T }>,
			rules: Rules,
		) => GameState | Refusal;
	};
	/** Runs once per tick, after income is paid. */
	readonly onTick?: (state: GameState, rules: Rules) => GameState;
	/** Runs for every event of every feature, once the step that emitted it is done. */
	readonly onEvent?: (state: GameState, event: GameEvent, rules: Rules) => GameState;
}

export const notBuilt = (): Refusal => 'not-built';
