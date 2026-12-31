import type { Content } from '@cscremental/content';
import { circuitCup } from '../circuits/index.ts';
import { modifiedAmount, modifiedNumber } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import { isShooting } from '../range/index.ts';
import type { FeatureRules, Rules } from '../rules.ts';
import { countOf, SEATS, type GameState, type SeatId } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { CUP_KILL_SECONDS } from './numbers.ts';

export { CUP_KILL_SECONDS } from './numbers.ts';

export type CupCommand = { readonly type: 'enterCup' };

export type CupEvent =
	| {
			readonly type: 'cupWon';
			/** The content id, or null for a cup of the endless circuits. */
			readonly cupId: string | null;
			readonly circuit: number;
	  }
	/** Follows `cupWon` when that was the last cup of its circuit. */
	| {
			readonly type: 'circuitWon';
			readonly circuit: number;
			readonly isNewBest: boolean;
			/** By how much it raised the best circuit. More than 1 when placement skipped some. */
			readonly newCircuits: number;
	  };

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

export const cupRules: FeatureRules<CupCommand> = {
	commands: {
		enterCup: (state, _, { content }) => {
			const blocker = cupBlocker(state, content);
			if (blocker) return blocker;
			const { run } = state;
			const money = run.money.sub(nextCup(state, content)!.fee);
			return { ...state, run: { ...run, money, activeCup: { elapsedTicks: 0 } } };
		},
	},

	onTick: (state, rules) => {
		const { run } = state;
		if (!run.activeCup) return state;
		const cup = nextCup(state, rules.content);
		if (!cup || (cup.needsPlayer && !isShooting(state))) return state;
		const elapsedTicks = run.activeCup.elapsedTicks + 1;
		if (elapsedTicks >= cup.ticks) return winCup(state, cup, rules);
		return { ...state, run: { ...run, activeCup: { elapsedTicks } } };
	},

	onEvent: (state, event, rules) => {
		if (event.type !== 'targetHit' || !state.run.activeCup) return state;
		// A kill is the hit that drops the target. A plate chip leaves it standing, so it is not a kill.
		if (state.session.range.targets.some(({ id }) => id === event.targetId)) return state;
		const cup = nextCup(state, rules.content);
		if (!cup) return state;
		const elapsedTicks = state.run.activeCup.elapsedTicks + CUP_KILL_SECONDS * TICKS_PER_SECOND;
		if (elapsedTicks >= cup.ticks) return winCup(state, cup, rules);
		return { ...state, run: { ...state.run, activeCup: { elapsedTicks } } };
	},
};

function winCup(state: GameState, { cupId, circuit }: NextCup, { content, emit }: Rules) {
	const cupsWon = state.run.cupsWon + 1;
	const won: GameState = { ...state, run: { ...state.run, cupsWon, activeCup: null } };
	emit({ type: 'cupWon', cupId, circuit });
	// Every circuit after the first has a single cup.
	if (cupId !== null && cupsWon < content.cups.size) return won;

	const newCircuits = Math.max(0, circuit - state.permanent.bestCircuit);
	const isNewBest = newCircuits > 0;
	emit({ type: 'circuitWon', circuit, isNewBest, newCircuits });
	return isNewBest ? { ...won, permanent: { ...won.permanent, bestCircuit: circuit } } : won;
}

/** The cup that is running or can be entered next, or null when there is none. */
export function nextCup(state: GameState, content: Content): NextCup | null {
	const { circuit, cupsWon } = state.run;
	const cup = circuit === 1 ? [...content.cups.values()][cupsWon] : undefined;
	if (!cup) return circuitCup(state, content);
	return {
		cupId: cup.id,
		circuit,
		fee: cupFee(state, content, cup.entryFee),
		ticks: cupTicks(state, content, cup.seconds),
		recruitsNeeded: cup.recruitsNeeded,
		needsPlayer: cup.needsPlayer && !state.permanent.subOutUnlocked,
	};
}

/** An entry fee with every discount. */
export function cupFee(state: GameState, content: Content, fee: Num | string): Num {
	return modifiedAmount(state, content, 'cupFee', fee);
}

/** How long a cup takes, with everything that shortens it. */
export function cupTicks(state: GameState, content: Content, seconds: number): number {
	const ticks = modifiedNumber(state, content, 'cupTime', seconds * TICKS_PER_SECOND);
	return Math.max(1, Math.round(ticks));
}

/** Why the next cup can't be entered right now, or null when it can. */
export function cupBlocker(
	state: GameState,
	content: Content,
): 'unavailable' | 'locked' | 'too-expensive' | null {
	const { activeCup, recruits, money } = state.run;
	const cup = nextCup(state, content);
	if (activeCup || !cup) return 'unavailable';
	if (SEATS.filter((seat) => recruits[seat]).length < cup.recruitsNeeded) return 'locked';
	return money.lt(cup.fee) ? 'too-expensive' : null;
}

/**
 * What the cups in content multiply team income by. All of them count as won when `startCircuit` is
 * above 1. `circuitMultiplier` covers the endless circuits.
 */
export function cupMultiplier({ run }: GameState, content: Content): Num {
	const cups = [...content.cups.values()];
	const won = run.startCircuit > 1 ? cups : cups.slice(0, run.cupsWon);
	return won.reduce((total, { incomeMultiplier }) => total.mul(incomeMultiplier), num(1));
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
