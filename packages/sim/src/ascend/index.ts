import type { Content } from '@cscremental/content';
import { num, type Num } from '../num.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import type { GameState, RunState } from '../state.ts';

export type AscendCommand = { readonly type: 'ascend' };

/** Emitted after the run was cleared, so features can prepare the new one. */
export type AscendEvent = {
	readonly type: 'ascended';
	/** The run that ended, such as to see who was in the team. */
	readonly previousRun: RunState;
	readonly renown: Num;
};

/** Missing: ending a run. That is `r4`. */
export const ascendRules: FeatureRules<AscendCommand> = {
	commands: { ascend: notBuilt },
};

/** Missing: always false. */
export function canAscend(state: GameState, content: Content): boolean {
	void state;
	void content;
	return false;
}

/** Missing: always 0. The Renown that ascending now would pay, based on `completedCircuit`. */
export function renownOnAscend(state: GameState, content: Content): Num {
	void state;
	void content;
	return num(0);
}
