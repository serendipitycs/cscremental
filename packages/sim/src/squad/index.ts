import type { Content } from '@cscremental/content';
import { placementCircuit } from '../circuits/index.ts';
import type { FeatureRules, Rules } from '../rules.ts';
import { RANKS } from '../recruits/index.ts';
import { SEATS, type GameState, type SquadJob } from '../state.ts';
import { isUnlockOpen } from '../unlocks/index.ts';
import { squadCaseCount } from './income.ts';
import { SQUAD_SIZE } from './numbers.ts';
import { bestOffers, clearOffers, rollSquadRecruits, teamIsFull, unsignedOffers } from './pick.ts';

export { squadIncomeMultiplier, squadCaseCount } from './income.ts';
export { CASES_PER_RANK, INCOME_PER_RANK, SQUAD_SIZE } from './numbers.ts';
export { squadLoadout, squadRank, squadRankIndex } from './rank.ts';
export { canChangeSquadJob } from './job.ts';

export type SquadCommand =
	/** Only at the start of a run, before the first cup is won. */
	| { readonly type: 'setSquadJob'; readonly job: SquadJob }
	/** Null lets the Coach decide each run. */
	| { readonly type: 'preferSquadJob'; readonly job: SquadJob | null };

export type SquadEvent =
	| { readonly type: 'squadFormed'; readonly job: SquadJob }
	| { readonly type: 'squadScouted'; readonly count: number };

export const squadRules: FeatureRules<SquadCommand> = {
	commands: {
		setSquadJob: (state, { job }) => {
			if (!isUnlockOpen(state, 'secondSquad')) return 'locked';
			if (!state.run.squad) return 'unavailable';
			if (state.run.cupsWon > 0) return 'unavailable';
			if (state.run.squad.job === job) return state;
			return { ...state, run: { ...state.run, squad: { ...state.run.squad, job } } };
		},

		preferSquadJob: (state, { job }) => {
			if (!isUnlockOpen(state, 'secondSquad')) return 'locked';
			if (state.permanent.squadJob === job) return state;
			return { ...state, permanent: { ...state.permanent, squadJob: job } };
		},
	},

	onTick: (state, rules) => formIfNeeded(state, rules),

	onEvent: (state, event, rules) => {
		if (event.type === 'recruitSigned' || event.type === 'circuitWon') {
			return formIfNeeded(state, rules);
		}
		if (event.type === 'cupWon') return payScouting(state, rules, { firstCup: true });
		return state;
	},
};

function formIfNeeded(state: GameState, rules: Rules): GameState {
	if (!teamIsFull(state)) return state;
	if (!isUnlockOpen(state, 'secondSquad')) return clearOffers(state);
	if (state.run.squad) return clearOffers(state);
	const formed = formSquad(state, rules.content);
	if (!formed.run.squad) return formed;
	rules.emit({ type: 'squadFormed', job: formed.run.squad.job });
	// A save that already won cups this run missed the start, so scouting pays at once.
	return formed.run.cupsWon > 0 ? payScouting(formed, rules, { firstCup: false }) : formed;
}

function formSquad(state: GameState, content: Content): GameState {
	let next = state;
	let recruits = bestOffers(next, content, unsignedOffers(next));
	if (recruits.length < SQUAD_SIZE) {
		const rolled = rollSquadRecruits(next, content);
		const seen = new Set(recruits.map(({ aliasId }) => aliasId));
		recruits = [...recruits, ...rolled.value.filter(({ aliasId }) => !seen.has(aliasId))].slice(
			0,
			SQUAD_SIZE,
		);
		next = { ...next, permanent: { ...next.permanent, rng: rolled.rng } };
	}
	const job = coachSquadJob(next, content);
	return clearOffers({ ...next, run: { ...next.run, squad: { recruits, job } } });
}

/**
 * Prize money when a Legend team would still be placed at or above the best circuit, otherwise
 * scouting. A preferred job wins over that.
 */
export function coachSquadJob(state: GameState, content: Content): SquadJob {
	if (state.permanent.squadJob) return state.permanent.squadJob;
	const legend = {
		...state,
		run: {
			...state.run,
			recruits: Object.fromEntries(
				SEATS.map((seat) => {
					const recruit = state.run.recruits[seat];
					return [seat, recruit && { ...recruit, caliber: RANKS.at(-1)!.caliber }];
				}),
			) as GameState['run']['recruits'],
		},
	};
	return placementCircuit(legend, content) >= state.permanent.bestCircuit
		? 'prizeMoney'
		: 'scouting';
}

function payScouting(
	state: GameState,
	rules: Rules,
	{ firstCup }: { readonly firstCup: boolean },
): GameState {
	const { squad } = state.run;
	if (!squad || squad.job !== 'scouting') return state;
	if (firstCup && state.run.cupsWon !== 1) return state;
	rules.emit({ type: 'squadScouted', count: squadCaseCount(state, rules.content) });
	return state;
}
