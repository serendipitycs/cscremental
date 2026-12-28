import type { Content, Seat } from '@cscremental/content';
import {
	affordableTraining,
	teamIncome,
	trainingPrice,
	type GameState,
	type Num,
	type SeatId,
} from '@cscremental/sim';

export type TrainingAmount = '1' | '10' | 'max';

export interface TrainingOffer {
	readonly levels: number;
	readonly price: Num;
	/** What the levels add to team income per second. */
	readonly gain: Num;
}

/** Null when nobody holds the seat. `max` offers one level when the player can't afford any. */
export function trainingOffer(
	state: GameState,
	content: Content,
	seat: SeatId,
	amount: TrainingAmount,
): TrainingOffer | null {
	const recruit = state.run.recruits[seat];
	if (!recruit) return null;
	const levels =
		amount === 'max' ? Math.max(1, affordableTraining(state, content, seat)) : Number(amount);
	const price = trainingPrice(state, content, seat, levels);
	if (!price) return null;

	// Asks the rules what the team would earn, so milestones and every bonus count.
	const trained = { ...recruit, trainingLevel: recruit.trainingLevel + levels };
	const recruits = { ...state.run.recruits, [seat]: trained };
	const after = teamIncome({ ...state, run: { ...state.run, recruits } }, content);
	return { levels, price, gain: after.sub(teamIncome(state, content)) };
}

export interface NextMilestone {
	readonly level: number;
	readonly multiplier: number;
	/** From 0 to 1, counted from the milestone before. */
	readonly progress: number;
}

export function nextMilestone(seat: Seat, trainingLevel: number): NextMilestone | null {
	const index = seat.milestones.findIndex(({ level }) => level > trainingLevel);
	const next = seat.milestones[index];
	if (!next) return null;
	const from = seat.milestones[index - 1]?.level ?? 0;
	return { ...next, progress: (trainingLevel - from) / (next.level - from) };
}

/** How much of a price is saved up, from 0 to 1. */
export function savedShare(money: Num, price: Num): number {
	return money.gte(price) ? 1 : money.div(price).toNumber();
}
