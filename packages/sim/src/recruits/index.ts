import type { Content } from '@cscremental/content';
import { isSeatOpen } from '../cups/index.ts';
import { keepLatest } from '../latest.ts';
import { atLevel, type ActiveModifier } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import type { FeatureRules, Rules } from '../rules.ts';
import {
	createRunState,
	SEATS,
	type GameState,
	type PlayerPosition,
	type SeatId,
} from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { caliberAfterCup, joiningCaliber, rankOf } from './caliber.ts';
import { SUB_OUT_SECONDS, type Rank } from './numbers.ts';
import { coachPick, fillOffers } from './offers.ts';

export { cupsUntilRank, isTopTeam, joiningCaliber, rankOf } from './caliber.ts';
export { OFFERS_PER_SEAT, RANKS, START_CALIBER, type Rank } from './numbers.ts';
export { coachPick } from './offers.ts';

/** The Coach never aims, buys or otherwise plays, whether the toggle is on or off. */
export function coachIsWorking(state: GameState): boolean {
	void state;
	return false;
}

export type RecruitCommand =
	/** `offer` is the position in `run.offers[seat]`. */
	| { readonly type: 'signRecruit'; readonly seat: SeatId; readonly offer: number }
	/** Signs the Coach's pick for every open seat. */
	| { readonly type: 'signCoachPicks' }
	/** One alias per seat. Null removes the star. */
	| { readonly type: 'starAlias'; readonly seat: SeatId; readonly aliasId: string | null }
	/** The player takes the seat, and its recruit waits on the bench. */
	| { readonly type: 'subIn'; readonly seat: SeatId }
	| { readonly type: 'subOut' }
	/** Turns the Coach on or off. He does nothing either way. */
	| { readonly type: 'setCoachEnabled'; readonly enabled: boolean };

export type RecruitEvent =
	| { readonly type: 'recruitSigned'; readonly seat: SeatId }
	/** The first full team, which unlocks subbing out and the Coach. Happens once per save. */
	| { readonly type: 'firstTeamCompleted' }
	| { readonly type: 'rankReached'; readonly seat: SeatId; readonly rank: Rank['id'] };

export const recruitRules: FeatureRules<RecruitCommand> = {
	commands: {
		signRecruit: (state, { seat, offer }, { content, emit }) => {
			const { run } = state;
			if (!isSeatOpen(state, content, seat)) return 'locked';
			if (run.recruits[seat]) return 'unavailable';
			const signed = run.offers[seat][offer];
			if (!signed) return 'unavailable';
			const price = signingPrice(state, content, seat);
			if (run.money.lt(price)) return 'too-expensive';

			const recruit = { ...signed, caliber: joiningCaliber(run), trainingLevel: 1 };
			const next: GameState = {
				...state,
				run: {
					...run,
					money: run.money.sub(price),
					recruits: { ...run.recruits, [seat]: recruit },
				},
			};
			emit({ type: 'recruitSigned', seat });

			const isFull = SEATS.every((other) => next.run.recruits[other]);
			if (!isFull || state.permanent.subOutUnlocked) return next;
			emit({ type: 'firstTeamCompleted' });
			return {
				...next,
				permanent: { ...next.permanent, subOutUnlocked: true, coachUnlocked: true },
			};
		},

		signCoachPicks: (state, _, { content, apply }) => {
			if (!state.permanent.coachUnlocked) return 'locked';
			let next = state;
			for (const seat of SEATS) {
				const offer = coachPick(next, content, seat);
				if (offer === null) continue;
				const result = apply(next, { type: 'signRecruit', seat, offer });
				if (typeof result !== 'string') next = result;
			}
			return next === state ? 'unavailable' : next;
		},

		starAlias: (state, { seat, aliasId }, { content }) => {
			if (aliasId !== null && content.aliases.get(aliasId)?.role !== seat) return 'unknown-id';
			const starredAliases = { ...state.permanent.starredAliases, [seat]: aliasId };
			return { ...state, permanent: { ...state.permanent, starredAliases } };
		},

		subIn: (state, { seat }) => {
			const { player } = state.run;
			if (!state.permanent.subOutUnlocked) return 'locked';
			if (player.isIn && player.seat === seat) return 'unavailable';
			return withPlayer(state, { seat, isIn: true });
		},

		subOut: (state) => {
			const { player } = state.run;
			if (!state.permanent.subOutUnlocked) return 'locked';
			if (!player.isIn) return 'unavailable';
			return withPlayer(state, { ...player, isIn: false });
		},

		setCoachEnabled: (state, { enabled }) => {
			if (!state.permanent.coachUnlocked) return 'locked';
			if (state.permanent.coachEnabled === enabled) return 'unavailable';
			return { ...state, permanent: { ...state.permanent, coachEnabled: enabled } };
		},
	},

	onTick: (state, rules) => {
		const next = fillOffers(state, rules.content);
		return isPlayerAway(next) ? tryCommand(next, rules, 'subOut') : next;
	},

	onEvent: (state, event, rules) => {
		if (event.type === 'cupWon') return gainCaliber(state, rules);
		if (event.type !== 'ascended') return state;
		const lastRunAliases = SEATS.flatMap((seat) => event.previousRun.recruits[seat]?.aliasId ?? []);
		// `ascend/` clears everything else in the run and leaves the old team to this.
		const { recruits } = createRunState();
		const next = {
			...state,
			run: { ...state.run, recruits },
			permanent: { ...state.permanent, lastRunAliases },
		};
		return fillOffers(next, rules.content);
	},
};

const withPlayer = (state: GameState, player: PlayerPosition): GameState => ({
	...state,
	run: { ...state.run, player },
});

function tryCommand(state: GameState, rules: Rules, type: 'signCoachPicks' | 'subOut'): GameState {
	const result = rules.apply(state, { type });
	return typeof result === 'string' ? state : result;
}

/** Everyone gains, on the bench too. `cupsWon` already includes the cup that was just won. */
function gainCaliber(state: GameState, { content, emit }: Rules): GameState {
	const recruits = { ...state.run.recruits };
	for (const seat of SEATS) {
		const recruit = recruits[seat];
		if (!recruit) continue;
		const caliber = caliberAfterCup(state, content, recruit.caliber, state.run.cupsWon - 1);
		recruits[seat] = { ...recruit, caliber };
		const rank = rankOf(caliber).id;
		if (rank !== rankOf(recruit.caliber).id) emit({ type: 'rankReached', seat, rank });
	}
	return { ...state, run: { ...state.run, recruits } };
}

/**
 * Subbing in counts as a command, so it starts a new minute even when the last shot was long ago.
 * That also means other commands put off subbing out, which costs nothing.
 */
function isPlayerAway({ run, permanent, session }: GameState): boolean {
	const quietTicks = Math.min(session.range.ticksSinceShot, session.idleTicks);
	return (
		permanent.subOutUnlocked && run.player.isIn && quietTicks >= SUB_OUT_SECONDS * TICKS_PER_SECOND
	);
}

/**
 * How long until the Coach signs his picks because nobody does anything, or null when he won't.
 * For now he never signs, so this is always null.
 */
export function ticksUntilCoachSigns(state: GameState): number | null {
	void state;
	return null;
}

/** Zero after the first ascension, when the whole team is free. */
export function signingPrice(state: GameState, content: Content, seat: SeatId): Num {
	return num(state.permanent.ascensions > 0 ? 0 : (content.seats.get(seat)?.baseCost ?? 0));
}

/** Every signed recruit counts, on the bench too. */
export const traitModifiers = keepLatest(
	({ run }, content) => [content, ...SEATS.map((seat) => run.recruits[seat]?.traitId)],
	(state, content): ActiveModifier[] =>
		SEATS.flatMap((seat) => {
			const trait = content.traits.get(state.run.recruits[seat]?.traitId ?? '');
			return trait ? [atLevel(trait.modifier, 1)] : [];
		}),
);
