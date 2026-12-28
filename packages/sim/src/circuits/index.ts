import type { Content } from '@cscremental/content';
import { cupFee, cupTicks, type NextCup } from '../cups/index.ts';
import { num, type Num } from '../num.ts';
import type { FeatureRules } from '../rules.ts';
import { countOf, SEATS, type GameState } from '../state.ts';
import { CIRCUITS } from './numbers.ts';
import { placeTeam } from './placement.ts';
import { affordableSourceLevels, circuitFee, openSources, sourcePrice } from './sources.ts';

export { circuitsGained, placementCircuit } from './placement.ts';
export {
	affordableSourceLevels,
	circuitFee,
	openSources,
	sourceIncome,
	sourcePrice,
} from './sources.ts';

export type CircuitCommand = {
	readonly type: 'buySource';
	/** The circuit that opened the source. */
	readonly circuit: number;
	/** `max` buys as many as the player can afford. */
	readonly levels: number | 'max';
};

/** The team skipped every circuit from `from` up to the new one. */
export type CircuitEvent = {
	readonly type: 'teamPlaced';
	readonly from: number;
	readonly circuit: number;
};

/**
 * After the Championship, circuits go on without end, each with one cup and one income source. A new
 * team is placed once all five are signed, and again at each new rank, which lets it use better items.
 */
export const circuitRules: FeatureRules<CircuitCommand> = {
	commands: {
		buySource: (state, { circuit, levels }, { content }) => {
			const { run } = state;
			if (!openSources(state, content).includes(circuit)) return 'locked';
			const count = levels === 'max' ? affordableSourceLevels(state, content, circuit) : levels;
			if (levels === 'max' && count === 0) return 'too-expensive';
			const level = countOf(run.sourceLevels, String(circuit)) + count;
			// A negative count would pay the player.
			if (!Number.isSafeInteger(level) || count < 1) {
				throw new RangeError(`Invalid levels: ${levels}`);
			}
			const price = sourcePrice(state, content, circuit, count)!;
			if (run.money.lt(price)) return 'too-expensive';
			return {
				...state,
				run: {
					...run,
					money: run.money.sub(price),
					sourceLevels: { ...run.sourceLevels, [circuit]: level },
				},
			};
		},
	},

	onEvent: (state, event, rules) => {
		const { run, permanent } = state;
		if (event.type === 'circuitWon') {
			const circuit = event.circuit + 1;
			const next = { ...state, run: { ...run, circuit, circuitStartTick: run.tick } };
			// A rank reached during Circuit 1 has no effect until its cups are won.
			return event.circuit === 1 ? placeTeam(next, rules) : next;
		}
		// Nobody skips the cups of the very first run. Several can be signed at once, and items are only
		// equipped for all of them after the last, so a later event may place the team further up.
		if (event.type === 'recruitSigned' && permanent.ascensions > 0) return placeTeam(state, rules);
		if (event.type === 'rankReached' && run.circuit > 1) return placeTeam(state, rules);
		return state;
	},
};

/** The next cup of an endless circuit, which `nextCup` continues with after the cups in content. */
export function circuitCup(state: GameState, content: Content): NextCup | null {
	const { circuit } = state.run;
	const fee = circuit > 1 ? circuitFee(content, circuit) : null;
	return (
		fee && {
			cupId: null,
			circuit,
			fee: cupFee(state, content, fee),
			ticks: cupTicks(state, content, CIRCUITS.cupSeconds),
			recruitsNeeded: SEATS.length,
			needsPlayer: false,
		}
	);
}

/** The highest circuit finished in this run, or 0. The circuits that placement skipped count too. */
export function completedCircuit({ run }: GameState, content: Content): number {
	if (run.circuit > 1) return run.circuit - 1;
	return content.cups.size > 0 && run.cupsWon >= content.cups.size ? 1 : 0;
}

/**
 * What the endless circuits multiply team income by, including the ones that placement skipped.
 * `cupMultiplier` covers the cups in content.
 */
export function circuitMultiplier({ run }: GameState, content: Content): Num {
	void content;
	return num(CIRCUITS.incomeMultiplier).pow(Math.max(0, run.circuit - 2));
}
