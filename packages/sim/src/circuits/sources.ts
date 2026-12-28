import type { Content } from '@cscremental/content';
import { modifiedAmount } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import { countOf, type GameState } from '../state.ts';
import { affordableLevels, incomeAtLevel } from '../team/index.ts';
import { CIRCUITS, SOURCES } from './numbers.ts';

/** The entry fee of a circuit without discounts, or null when content has no cups to start from. */
export function circuitFee(content: Content, circuit: number): Num | null {
	const championship = [...content.cups.values()].at(-1);
	return championship ? levelPrice(championship.entryFee, CIRCUITS.feeGrowth, circuit - 1) : null;
}

/** The circuits whose income source can be bought, oldest first. */
export function openSources(state: GameState, content: Content): number[] {
	const newest = state.run.circuit - 1;
	if (content.cups.size === 0) return [];
	const oldest = Math.max(1, newest - SOURCES.open + 1);
	return Array.from({ length: Math.max(0, newest - oldest + 1) }, (_, index) => oldest + index);
}

/** What the next levels of a source cost, or null when it isn't open. */
export function sourcePrice(
	state: GameState,
	content: Content,
	circuit: number,
	levels = 1,
): Num | null {
	const baseCost = sourceBaseCost(state, content, circuit);
	const level = countOf(state.run.sourceLevels, String(circuit));
	return baseCost && levelPrice(baseCost, SOURCES.costGrowth, level, levels);
}

/** How many levels buying `max` of a source gets right now. */
export function affordableSourceLevels(
	state: GameState,
	content: Content,
	circuit: number,
): number {
	const baseCost = sourceBaseCost(state, content, circuit);
	const level = countOf(state.run.sourceLevels, String(circuit));
	return baseCost ? affordableLevels(state.run.money, baseCost, SOURCES.costGrowth, level) : 0;
}

function sourceBaseCost(state: GameState, content: Content, circuit: number): Num | null {
	if (!openSources(state, content).includes(circuit)) return null;
	return circuitFee(content, circuit)!.mul(SOURCES.feeShare);
}

/**
 * Money per second from all sources, from their levels only. `startingIncome` raises what the levels
 * that came with the placement earn, as it does for the first level of each recruit.
 */
export function sourceIncome(state: GameState, content: Content): Num {
	const { sourceLevels, startCircuit } = state.run;
	const levels = Object.entries(sourceLevels);
	if (levels.length === 0) return num(0);

	const incomeOf = incomeOfSources(content);
	const total = incomeOf(levels.map(([circuit, level]) => [Number(circuit), level]));
	const atStart = incomeOf(
		startingSources(startCircuit).map(([circuit, level]) => [
			circuit,
			Math.min(level, countOf(sourceLevels, String(circuit))),
		]),
	);
	return atStart.eq(0)
		? total
		: total.sub(atStart).add(modifiedAmount(state, content, 'startingIncome', atStart));
}

function incomeOfSources(content: Content) {
	const cupBonus = [...content.cups.values()].reduce(
		(product, { incomeMultiplier }) => product * incomeMultiplier,
		1,
	);
	const first = circuitFee(content, 1)
		?.mul(SOURCES.feeShare)
		.div(SOURCES.paybackSeconds * cupBonus);
	return (levels: readonly SourceLevel[]) =>
		levels.reduce((sum, [circuit, level]) => {
			if (!first || level === 0) return sum;
			const incomePerLevel = first.mul(num(CIRCUITS.incomeGrowth).pow(circuit - 1));
			return sum.add(incomeAtLevel({ incomePerLevel, milestones: SOURCES.milestones }, level));
		}, num(0));
}

/** A circuit and the level of its source. */
type SourceLevel = readonly [circuit: number, level: number];

/** The sources that come free with being placed in a circuit. A run that starts in Circuit 1 has none. */
export function startingSources(startCircuit: number): SourceLevel[] {
	const newest = startCircuit - 1;
	const { count, levels } = SOURCES.start;
	return Array.from({ length: count + 1 }, (_, index): SourceLevel => {
		const circuit = newest - count + index;
		return [circuit, circuit === newest ? 1 : levels];
	}).filter(([circuit]) => circuit >= 1);
}
