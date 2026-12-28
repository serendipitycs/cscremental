import type { Content } from '@cscremental/content';
import {
	circuitMultiplier,
	newestCase,
	num,
	type GameEvent,
	type GameState,
	type NextCup,
	type Num,
} from '@cscremental/sim';

export function cupName({ cupId, circuit }: Pick<NextCup, 'cupId' | 'circuit'>, content: Content) {
	return content.cups.get(cupId ?? '')?.name ?? `Circuit ${circuit} cup`;
}

/**
 * What winning a cup brings, in a few words each. Circuit cups have no content entry. Without
 * `newCircuits`, `state` must be from before the win.
 */
export function cupRewards(
	state: GameState,
	content: Content,
	cupId: string | null,
	multiplier: (value: Num) => string,
	circuit = state.run.circuit,
	newCircuits = circuit - state.permanent.bestCircuit,
): string[] {
	const cup = content.cups.get(cupId ?? '');
	if (!cup) return circuitRewards(state, content, circuit, newCircuits, multiplier);
	const rewards: string[] = [];
	if (cup.incomeMultiplier > 1) {
		rewards.push(`${multiplier(num(cup.incomeMultiplier))} team income`);
	}
	if (state.permanent.ascensions === 0) {
		for (const { name, opensAfter } of content.seats.values()) {
			if (opensAfter?.kind === 'cup' && opensAfter.cupId === cup.id) {
				rewards.push(`Opens the ${name} seat`);
			}
		}
	}
	const reward = content.cases.get(cup.rewardCaseId ?? '');
	if (reward) rewards.push(`Free ${reward.name}`);
	if (cup.id === lastCupId(content)) {
		rewards.push(...bestCircuitCases(state, content, newCircuits, multiplier), 'Lets you ascend');
	}
	return rewards;
}

function circuitRewards(
	state: GameState,
	content: Content,
	circuit: number,
	newCircuits: number,
	multiplier: (value: Num) => string,
): string[] {
	const rewards: string[] = [];
	const before = withCircuit(state, circuit);
	const after = withCircuit(state, circuit + 1);
	const gained = circuitMultiplier(after, content).div(circuitMultiplier(before, content));
	if (gained.gt(1)) rewards.push(`${multiplier(gained)} team income`);
	rewards.push(`Opens the Circuit ${circuit} source`);
	rewards.push(...bestCircuitCases(state, content, newCircuits, multiplier));
	return rewards;
}

/** Only a new best pays cases: one for each circuit above the old one, skipped ones included. */
function bestCircuitCases(
	state: GameState,
	content: Content,
	newCircuits: number,
	multiplier: (value: Num) => string,
): string[] {
	if (newCircuits <= 0) return [];
	// Cups put cases on sale, and by the end of a circuit all of them are won.
	const cupsWon = Math.max(state.run.cupsWon, content.cups.size);
	const lootCase = newestCase({ ...state, run: { ...state.run, cupsWon } }, content);
	if (!lootCase) return [];
	const count = newCircuits > 1 ? ` ${multiplier(num(newCircuits))}` : '';
	return [`Free ${lootCase.name}${count}`];
}

/** The cup that finishes the first circuit. */
function lastCupId(content: Content): string | null {
	return [...content.cups.keys()].at(-1) ?? null;
}

function withCircuit(state: GameState, circuit: number): GameState {
	return { ...state, run: { ...state.run, circuit } };
}

/** The message for a won cup, or null for every other event. */
export function cupWonNews(
	event: GameEvent,
	{
		state,
		content,
		multiplier,
	}: { state: GameState; content: Content; multiplier: (value: Num) => string },
): string | null {
	const last = lastCupId(content);
	if (event.type === 'cupWon' && event.cupId !== null && event.cupId !== last) {
		return message(event.cupId, event.circuit);
	}
	// The last cup of a circuit waits for this event, which follows at once and knows how many cases
	// the win pays.
	if (event.type === 'circuitWon') {
		return message(event.circuit === 1 ? last : null, event.circuit, event.newCircuits);
	}
	return null;

	function message(cupId: string | null, circuit: number, newCircuits?: number): string {
		const rewards = cupRewards(state, content, cupId, multiplier, circuit, newCircuits);
		return [`${cupName({ cupId, circuit }, content)} won`, ...rewards].join(' · ');
	}
}
