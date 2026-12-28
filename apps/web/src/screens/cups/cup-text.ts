import type { Content } from '@cscremental/content';
import { num, type GameState, type NextCup, type Num } from '@cscremental/sim';

export function cupName({ cupId, circuit }: Pick<NextCup, 'cupId' | 'circuit'>, content: Content) {
	return content.cups.get(cupId ?? '')?.name ?? `Circuit ${circuit} cup`;
}

/** What winning a cup of the first run brings, in a few words each. */
export function cupRewards(
	state: GameState,
	content: Content,
	cupId: string | null,
	multiplier: (value: Num) => string,
): string[] {
	const cup = content.cups.get(cupId ?? '');
	if (!cup) return [];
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
