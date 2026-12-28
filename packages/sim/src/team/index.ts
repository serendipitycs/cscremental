import type { Content, Seat } from '@cscremental/content';
import { modifiedAmount } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import type { FeatureRules } from '../rules.ts';
import { SEATS, type GameState, type SeatId } from '../state.ts';
import { affordableLevels } from './affordable-levels.ts';

export { affordableLevels } from './affordable-levels.ts';

export type TeamCommand = {
	readonly type: 'train';
	readonly seat: SeatId;
	/** `max` buys as many as the player can afford. */
	readonly levels: number | 'max';
	/** The Coach sets it for time away. Nobody hears of such training, so contracts don't count it. */
	readonly whileAway?: true;
};

export type TeamEvent = {
	readonly type: 'recruitTrained';
	readonly seat: SeatId;
	/** After the training. */
	readonly level: number;
};

export const teamRules: FeatureRules<TeamCommand> = {
	commands: {
		train: (state, { seat, levels, whileAway }, { content, emit }) => {
			const { run, session } = state;
			if (!content.seats.has(seat)) return 'unknown-id';
			const recruit = run.recruits[seat];
			if (!recruit) return 'locked';

			const count = levels === 'max' ? affordableTraining(state, content, seat) : levels;
			if (levels === 'max' && count === 0) return 'too-expensive';
			const trainingLevel = recruit.trainingLevel + count;
			// A negative count would pay the player.
			if (!Number.isSafeInteger(trainingLevel) || count < 1) {
				throw new RangeError(`Invalid levels: ${levels}`);
			}
			const price = trainingPrice(state, content, seat, count);
			if (!price || run.money.lt(price)) return 'too-expensive';
			if (!whileAway) emit({ type: 'recruitTrained', seat, level: trainingLevel });
			const awayLevels = { ...session.awayLevels, [seat]: awayLevelsOf(state, seat) + count };
			return {
				...state,
				session: whileAway ? { ...session, awayLevels } : session,
				run: {
					...run,
					money: run.money.sub(price),
					recruits: { ...run.recruits, [seat]: { ...recruit, trainingLevel } },
				},
			};
		},
	},

	onEvent: (state, event) => {
		if (event.type !== 'ascended' || !state.session.awayLevels) return state;
		return { ...state, session: { ...state.session, awayLevels: {} } };
	},
};

/** Levels a recruit gained while the game was closed. Reloading forgets those of earlier absences. */
export function awayLevelsOf({ session }: GameState, seat: SeatId): number {
	return session.awayLevels?.[seat] ?? 0;
}

/**
 * Money per second from all recruits, on the bench too, with their levels and milestones.
 * `teamIncome` adds cups, items and the tree.
 *
 * After an ascension, recruits come with their first level for free. `startingIncome` raises only
 * what those levels earn, so it helps early and fades as the team trains.
 */
export function seatIncome(state: GameState, content: Content): Num {
	let total = num(0);
	let atStart = num(0);
	for (const seat of SEATS) {
		const data = content.seats.get(seat);
		if (!state.run.recruits[seat] || !data) continue;
		total = total.add(recruitIncome(state, content, seat));
		atStart = atStart.add(incomeAtLevel(data, 1));
	}
	if (state.permanent.ascensions === 0 || atStart.eq(0)) return total;
	return total.sub(atStart).add(modifiedAmount(state, content, 'startingIncome', atStart));
}

/** Money per second from one recruit, before every bonus for the whole team. 0 for an empty seat. */
export function recruitIncome(state: GameState, content: Content, seat: SeatId): Num {
	const recruit = state.run.recruits[seat];
	const data = content.seats.get(seat);
	return recruit && data ? incomeAtLevel(data, recruit.trainingLevel) : num(0);
}

/** Recruits and the sources of the endless circuits earn by the same rule. */
export function incomeAtLevel(
	{
		incomePerLevel,
		milestones,
	}: Pick<Seat, 'milestones'> & { readonly incomePerLevel: Num | string },
	level: number,
): Num {
	return milestones
		.filter((milestone) => level >= milestone.level)
		.reduce((income, { multiplier }) => income.mul(multiplier), num(incomePerLevel).mul(level));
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

/** How many levels training with `max` buys right now. */
export function affordableTraining(state: GameState, content: Content, seat: SeatId): number {
	const recruit = state.run.recruits[seat];
	const data = content.seats.get(seat);
	if (!recruit || !data) return 0;
	return affordableLevels(state.run.money, data.baseCost, data.costGrowth, recruit.trainingLevel);
}
