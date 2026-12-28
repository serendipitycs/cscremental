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
	if ([...content.cups.keys()].at(-1) === cup.id) rewards.push('Lets you ascend');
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
	// Only a new best pays cases: one for each circuit above the old one, skipped ones included.
	const lootCase = newCircuits > 0 ? newestCase(after, content) : null;
	if (lootCase) {
		const count = newCircuits > 1 ? ` ${multiplier(num(newCircuits))}` : '';
		rewards.push(`Free ${lootCase.name}${count}`);
	}
	return rewards;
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
	if (event.type === 'cupWon' && event.cupId !== null) {
		const rewards = cupRewards(state, content, event.cupId, multiplier, event.circuit);
		return [`${cupName(event, content)} won`, ...rewards].join(' · ');
	}
	// Circuit cups wait for this event, which follows at once and knows how many cases the win pays.
	if (event.type === 'circuitWon' && event.circuit > 1) {
		const { circuit, newCircuits } = event;
		const rewards = cupRewards(state, content, null, multiplier, circuit, newCircuits);
		return [`${cupName({ cupId: null, circuit }, content)} won`, ...rewards].join(' · ');
	}
	return null;
}
