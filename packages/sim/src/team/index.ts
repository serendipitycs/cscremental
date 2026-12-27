import type { Content } from '@cscremental/content';
import { num, type Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import type { GameState, SeatId } from '../state.ts';

export type TeamCommand = {
	readonly type: 'train';
	readonly seat: SeatId;
	/** `max` buys as many as the player can afford. */
	readonly levels: number | 'max';
};

/** Missing: training, and starting income after an ascension. That is `r2`. */
export const teamRules: FeatureRules<TeamCommand> = {
	commands: { train: notBuilt },
};

/**
 * Missing: always 0. Money per second from all recruits, with their levels and milestones only.
 * `teamIncome` adds cups, items and the tree.
 */
export function seatIncome(state: GameState, content: Content): Num {
	void state;
	void content;
	return num(0);
}

/** What the next levels of a recruit cost, or null when nobody holds the seat. */
export function trainingPrice(
	state: GameState,
	content: Content,
	seat: SeatId,
	levels = 1,
): Num | null {
	const recruit = state.run.recruits[seat];
	const data = content.seats.get(seat);
	if (!recruit || !data) return null;
	return levelPrice(data.baseCost, data.costGrowth, recruit.trainingLevel, levels);
}
