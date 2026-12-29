import type { Content } from '@cscremental/content';
import type { AscendCommand } from './ascend/index.ts';
import type { AwayCommand } from './away/index.ts';
import type { CaseCommand } from './cases/index.ts';
import type { CircuitCommand } from './circuits/index.ts';
import type { CupCommand } from './cups/index.ts';
import { createEngine } from './engine.ts';
import type { GameEvent } from './events.ts';
import type { ItemCommand } from './items/index.ts';
import type { RangeCommand } from './range/index.ts';
import type { RecruitCommand } from './recruits/index.ts';
import type { SquadCommand } from './squad/index.ts';
import type { Refusal } from './rules.ts';
import type { GameState } from './state.ts';
import type { TeamCommand } from './team/index.ts';
import type { TourCommand } from './tours/index.ts';
import type { TreeCommand } from './tree/index.ts';

/** Everything a player can do. Each feature defines its own commands. */
export type Command =
	| AscendCommand
	| AwayCommand
	| CaseCommand
	| CircuitCommand
	| CupCommand
	| ItemCommand
	| RangeCommand
	| RecruitCommand
	| SquadCommand
	| TeamCommand
	| TourCommand
	| TreeCommand;

export type CommandResult =
	| { readonly ok: true; readonly state: GameState; readonly events: readonly GameEvent[] }
	| { readonly ok: false; readonly reason: Refusal };

export function applyCommand(state: GameState, content: Content, command: Command): CommandResult {
	const { rules, events, deliver } = createEngine(content);
	const result = rules.apply(state, command);
	if (typeof result === 'string') return { ok: false, reason: result };
	const next = deliver(result);
	return { ok: true, state: { ...next, session: { ...next.session, idleTicks: 0 } }, events };
}
