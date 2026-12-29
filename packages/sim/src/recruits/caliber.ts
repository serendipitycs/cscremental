import type { Content } from '@cscremental/content';
import { modifiedNumber } from '../modifiers.ts';
import { SEATS, type GameState, type RunState, type SeatId } from '../state.ts';
import { ELO, RANKS, START_CALIBER, type Rank } from './numbers.ts';

export function rankOf(caliber: number): Rank {
	return RANKS.findLast((rank) => caliber >= rank.caliber) ?? RANKS[0];
}

/** Whether all five recruits are signed and have the last rank, so that nobody climbs any more. */
export function isTopTeam({ recruits }: RunState): boolean {
	return SEATS.every((seat) => {
		const recruit = recruits[seat];
		return recruit !== null && rankOf(recruit.caliber) === RANKS.at(-1);
	});
}

/**
 * A recruit who joins late starts at the team's level, because ranks depend on the cups won in the
 * run. Otherwise the last recruits of the first run would stay ranks behind the others.
 */
export function joiningCaliber({ recruits }: RunState): number {
	return Math.max(
		START_CALIBER,
		...Object.values(recruits).map((recruit) => recruit?.caliber ?? 0),
	);
}

/**
 * Caliber after winning one more cup. Whole numbers, so that a rounding difference between browsers
 * never decides a rank.
 */
export function caliberAfterCup(
	state: GameState,
	content: Content,
	caliber: number,
	cupsWonBefore: number,
): number {
	const opponents = START_CALIBER + ELO.opponentGain * cupsWonBefore;
	const gain = ELO.maxGain / (1 + 10 ** ((caliber - opponents) / ELO.scale));
	return Math.round(caliber + modifiedNumber(state, content, 'caliberGain', gain));
}

/**
 * How many more cups the recruit in a seat must win to reach a rank, or 0 once it is reached. For an
 * empty seat, it answers for a recruit who joins now.
 */
export function cupsUntilRank(
	state: GameState,
	content: Content,
	seat: SeatId,
	rank: Rank['id'],
): number {
	const goal = RANKS.find(({ id }) => id === rank)!.caliber;
	let caliber = state.run.recruits[seat]?.caliber ?? joiningCaliber(state.run);
	let cups = 0;
	for (; caliber < goal; cups++) {
		caliber = caliberAfterCup(state, content, caliber, state.run.cupsWon + cups);
	}
	return cups;
}
