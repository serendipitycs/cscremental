import type { Content } from '@cscremental/content';
import { completedCircuit } from '../circuits/index.ts';
import { num, type Num } from '../num.ts';
import type { FeatureRules } from '../rules.ts';
import { createRunState, type GameState, type RunState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { RENOWN_BUILD_UP, RENOWN_PER_CIRCUIT } from './numbers.ts';

export { RENOWN_BUILD_UP, RENOWN_PER_CIRCUIT } from './numbers.ts';

const START_TICK = RENOWN_BUILD_UP.startSeconds * TICKS_PER_SECOND;
const GROWTH_TICKS = RENOWN_BUILD_UP.fullSeconds * TICKS_PER_SECOND - START_TICK;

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

	onEvent: (state, event) => {
		if (event.type !== 'tourReward' || event.reward.kind !== 'renown') return state;
		const { permanent } = state;
		const renown = permanent.renown.add(renownForBestRuns(state, event.reward.bestRuns));
		return { ...state, permanent: { ...permanent, renown } };
	},
};

/**
 * True once the run has finished a circuit. It must also have won a cup, because later runs start
 * far above circuit 1 and would otherwise pay for circuits before anything was played.
 */
export function canAscend(state: GameState, content: Content): boolean {
	return state.run.cupsWon > 0 && completedCircuit(state, content) > 0;
}

/**
 * The Renown that ascending now would pay, in whole numbers. It is 0 while ascending isn't possible,
 * and also early in a later run, when it is possible.
 */
export function renownOnAscend(state: GameState, content: Content): Num {
	// Multiplied before dividing, because a share such as 0.7 isn't exact and could lose a point.
	return num(Math.floor((fullPay(state, content) * grownTicks(state)) / GROWTH_TICKS));
}

/** What ascending in the same circuit pays once the payout has built up. */
export function fullRenownOnAscend(state: GameState, content: Content): Num {
	return num(fullPay(state, content));
}

/** What full runs to the best circuit so far would pay. A Tour gives Renown in this unit. */
export function renownForBestRuns({ permanent }: GameState, bestRuns: number): Num {
	return num(Math.floor(permanent.bestCircuit * RENOWN_PER_CIRCUIT * bestRuns));
}

export interface RenownBuildUp {
	/** The part of the full payout that ascending pays now, from 0 to 1. */
	readonly share: number;
	/** Time to play until the payout starts to grow, or 0. */
	readonly ticksUntilStart: number;
	/** Time to play until the payout is complete, or 0. */
	readonly ticksUntilFull: number;
}

export function renownBuildUp(state: GameState): RenownBuildUp {
	const isFirstRun = state.permanent.ascensions === 0;
	const ticksUntil = (tick: number) => (isFirstRun ? 0 : Math.max(0, tick - state.run.tick));
	return {
		share: grownTicks(state) / GROWTH_TICKS,
		ticksUntilStart: ticksUntil(START_TICK),
		ticksUntilFull: ticksUntil(START_TICK + GROWTH_TICKS),
	};
}

/** Counts only time played, so a closed game builds up nothing. The first run always pays in full. */
function grownTicks({ run, permanent }: GameState): number {
	if (permanent.ascensions === 0) return GROWTH_TICKS;
	return Math.min(GROWTH_TICKS, Math.max(0, run.tick - START_TICK));
}

function fullPay(state: GameState, content: Content): number {
	return canAscend(state, content) ? completedCircuit(state, content) * RENOWN_PER_CIRCUIT : 0;
}
