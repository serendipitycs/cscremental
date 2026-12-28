import type { Content } from '@cscremental/content';
import {
	circuitMultiplier,
	newestCase,
	num,
	type GameState,
	type NextCup,
	type Num,
} from '@cscremental/sim';

export function cupName({ cupId, circuit }: Pick<NextCup, 'cupId' | 'circuit'>, content: Content) {
	return content.cups.get(cupId ?? '')?.name ?? `Circuit ${circuit} cup`;
}

/** What winning a cup brings, in a few words each. Circuit cups have no content entry. */
export function cupRewards(
	state: GameState,
	content: Content,
	cupId: string | null,
	multiplier: (value: Num) => string,
	circuit = state.run.circuit,
): string[] {
	const cup = content.cups.get(cupId ?? '');
	if (!cup) return circuitRewards(state, content, circuit, multiplier);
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
	multiplier: (value: Num) => string,
): string[] {
	const rewards: string[] = [];
	const before = withCircuit(state, circuit);
	const after = withCircuit(state, circuit + 1);
	const gained = circuitMultiplier(after, content).div(circuitMultiplier(before, content));
	if (gained.gt(1)) rewards.push(`${multiplier(gained)} team income`);
	rewards.push(`Opens the Circuit ${circuit} source`);
	// A new best also pays cases. After the win, bestCircuit is that circuit.
	if (circuit >= state.permanent.bestCircuit) {
		const lootCase = newestCase(after, content);
		if (lootCase) rewards.push(`Free ${lootCase.name}`);
	}
	return rewards;
}

function withCircuit(state: GameState, circuit: number): GameState {
	return { ...state, run: { ...state.run, circuit } };
}
