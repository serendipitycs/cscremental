import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState, PermanentState, RunState } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { coachRules } from './coach.ts';

interface Change {
	readonly run?: Partial<RunState>;
	readonly permanent?: Partial<PermanentState>;
	readonly session?: Partial<GameState['session']>;
}

/** The first full team with the player out and a cup running, so there is no fee to save for. */
function coached({ run, permanent, session }: Change = {}): GameState {
	const { fullTeam } = samples;
	return {
		run: { ...fullTeam.run, activeCup: { elapsedTicks: 0 }, ...run },
		permanent: { ...fullTeam.permanent, ...permanent },
		session: {
			...fullTeam.session,
			range: { ...fullTeam.session.range, ticksSinceShot: 1000 },
			...session,
		},
	};
}

/** Every command he gives in one tick. */
function watch(state: GameState) {
	const commands: unknown[] = [];
	coachRules.onTick!(state, {
		content,
		emit: () => {},
		apply: (before, command) => {
			commands.push(command);
			return before;
		},
	});
	return commands;
}

const maxedAim = {
	'hit-pay': 60,
	'auto-reload': 1,
	'hold-to-fire': 1,
	'extra-targets': 4,
	'forgiving-hitbox': 5,
	'bonus-bots': 5,
};

describe('the Coach', () => {
	it('never aims, buys or otherwise plays, whether the toggle is on or off', () => {
		expect(watch(coached({ permanent: { coachUnlocked: false } }))).toEqual([]);
		expect(watch(coached({ permanent: { coachEnabled: false } }))).toEqual([]);
		expect(watch(coached({ permanent: { coachEnabled: true } }))).toEqual([]);
		expect(watch(coached({ run: { money: num('1e60'), upgradeLevels: maxedAim } }))).toEqual([]);
		const trained = coachRules.onEvent!(
			coached({ permanent: { coachEnabled: true } }),
			{ type: 'awayIncomePaid', awaySeconds: 90, seconds: 90, money: num(100) },
			{ content, emit: () => {}, apply: (before) => before },
		);
		expect(trained.run.recruits).toEqual(samples.fullTeam.run.recruits);
	});
});

describe('hit pay', () => {
	const nobody = { entry: null, support: null, rifler: null, sniper: null, leader: null };
	const isIn = { seat: 'leader', isIn: true } as const;

	/** `focus` is how full the bar is. */
	const shooting = (run: Partial<RunState>, focus: number): GameState => {
		const { range } = samples.fullTeam.session;
		const session = { range: { ...range, ticksSinceShot: 0, focus } };
		return coached({ run: { player: isIn, ...run }, session });
	};
	/** A new run, while the player still chooses recruits. */
	const early = (hitPay: number) =>
		shooting(
			{ recruits: nobody, cupsWon: 0, upgradeLevels: { ...maxedAim, 'hit-pay': hitPay } },
			0,
		);
	/** A well trained team, whose Focus income is far above what the hits are worth. */
	const late = (hitPay: number) =>
		shooting({ money: num(1e11), upgradeLevels: { ...maxedAim, 'hit-pay': hitPay } }, 1);

	/** What the hits of one minute really pay, with two body hits per second. */
	const playMinute = (start: GameState) => {
		let state: GameState = { ...start, permanent: { ...start.permanent, coachUnlocked: false } };
		let paid = num(0);
		for (let tick = 0; tick < 60 * TICKS_PER_SECOND; tick++) {
			state = advance(state, content, 1).state;
			const target = state.session.range.targets[0];
			if (!target || tick % 5 !== 0) continue;
			const shot = applyCommand(state, content, { type: 'shoot', aim: target.body });
			if (!shot.ok) throw new Error(shot.reason);
			state = shot.state;
			for (const event of shot.events) {
				if (event.type === 'targetHit') paid = paid.add(event.pay);
			}
		}
		return paid.toNumber();
	};

	it('pays more early in a run, when better hits really pay more', () => {
		expect(playMinute(early(11))).toBeGreaterThan(playMinute(early(10)) * 1.3);
	});

	it('pays nothing late in a run, when hits pay nothing', () => {
		expect(playMinute(late(36))).toBe(0);
		expect(playMinute(late(37))).toBe(0);
	});
});
