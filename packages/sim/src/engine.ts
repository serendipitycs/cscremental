import type { Content } from '@cscremental/content';
import { ascendRules } from './ascend/index.ts';
import { awayRules } from './away/index.ts';
import { caseRules } from './cases/index.ts';
import { circuitRules } from './circuits/index.ts';
import type { Command } from './commands.ts';
import { coachRules } from './cups/coach.ts';
import { cupRules } from './cups/index.ts';
import type { GameEvent } from './events.ts';
import { itemRules } from './items/index.ts';
import { rangeRules } from './range/index.ts';
import { recruitRules } from './recruits/index.ts';
import type { FeatureRules, Refusal, Rules } from './rules.ts';
import { squadRules } from './squad/index.ts';
import type { GameState } from './state.ts';
import { teamRules } from './team/index.ts';
import { tourRules } from './tours/index.ts';
import { treeRules } from './tree/index.ts';

/**
 * Ticks and events reach the features in this order. The player's own shots come first. Items come
 * before the second squad and circuits, because where a team is placed depends on what it has
 * equipped and on the squad's job. The Coach spends
 * what is left once everything else has happened, and ascending by itself comes last.
 */
export const FEATURES: readonly FeatureRules<never>[] = [
	rangeRules,
	recruitRules,
	teamRules,
	cupRules,
	caseRules,
	itemRules,
	squadRules,
	circuitRules,
	ascendRules,
	awayRules,
	tourRules,
	coachRules,
	treeRules,
];

type Handler = (state: GameState, command: Command, rules: Rules) => GameState | Refusal;

const handlers: FeatureRules<Command>['commands'] = {
	...rangeRules.commands,
	...recruitRules.commands,
	...teamRules.commands,
	...cupRules.commands,
	...circuitRules.commands,
	...caseRules.commands,
	...itemRules.commands,
	...squadRules.commands,
	...ascendRules.commands,
	...awayRules.commands,
	...tourRules.commands,
	...treeRules.commands,
};

export interface Engine {
	readonly rules: Rules;
	/** Everything emitted so far, oldest first. */
	readonly events: readonly GameEvent[];
	/** Lets every feature react to the new events, and to the events which that causes. */
	readonly deliver: (state: GameState) => GameState;
}

/** Used for one call from outside, and then thrown away. Tests can pass their own `features`. */
export function createEngine(content: Content, features = FEATURES): Engine {
	const events: GameEvent[] = [];
	let delivered = 0;

	const rules: Rules = {
		content,
		emit: (event) => void events.push(event),
		apply: (state, command) => {
			const before = events.length;
			// The type checker can't see that the handler belongs to this type of command.
			const result = (handlers[command.type] as Handler)(state, command, rules);
			// A refused command did nothing, so it has nothing to tell.
			if (typeof result === 'string') events.length = before;
			return result;
		},
	};

	return {
		rules,
		events,
		deliver: (state) => {
			let next = state;
			for (; delivered < events.length; delivered++) {
				for (const { onEvent } of features) {
					if (onEvent) next = onEvent(next, events[delivered]!, rules);
				}
			}
			return next;
		},
	};
}
