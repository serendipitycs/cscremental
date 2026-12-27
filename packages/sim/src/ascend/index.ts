import type { Content } from '@cscremental/content';
import { completedCircuit } from '../circuits/index.ts';
import { num, type Num } from '../num.ts';
import type { FeatureRules } from '../rules.ts';
import { createRunState, type GameState, type RunState } from '../state.ts';
import { RENOWN_PER_CIRCUIT } from './numbers.ts';

export { RENOWN_PER_CIRCUIT } from './numbers.ts';

export type AscendCommand = { readonly type: 'ascend' };

/**
 * Emitted once the run was cleared, so features can prepare the new one. The old recruits are still
 * in their seats, because `recruits/` clears them when it hears this.
 */
export type AscendEvent = {
	readonly type: 'ascended';
	/** The run that ended, such as to see who was in the team. */
	readonly previousRun: RunState;
	/** What it paid. */
	readonly renown: Num;
};

export const ascendRules: FeatureRules<AscendCommand> = {
	commands: {
		ascend: (state, _, { content, emit }) => {
			if (!canAscend(state, content)) return 'locked';
			const { run, permanent } = state;
			const renown = renownOnAscend(state, content);
			emit({ type: 'ascended', previousRun: run, renown });
			return {
				...state,
				run: { ...createRunState(), recruits: run.recruits },
				permanent: {
					...permanent,
					renown: permanent.renown.add(renown),
					ascensions: permanent.ascensions + 1,
				},
			};
		},
	},
};

/**
 * True once the run has finished a circuit. It must also have won a cup, because later runs start
 * far above circuit 1 and would otherwise pay for circuits before anything was played.
 */
export function canAscend(state: GameState, content: Content): boolean {
	return state.run.cupsWon > 0 && completedCircuit(state, content) > 0;
}

/** The Renown that ascending now would pay, or 0 while that isn't possible. */
export function renownOnAscend(state: GameState, content: Content): Num {
	return num(canAscend(state, content) ? completedCircuit(state, content) : 0).mul(
		RENOWN_PER_CIRCUIT,
	);
}
