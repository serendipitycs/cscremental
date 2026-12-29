import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { createEngine } from '../engine.ts';
import type { GameEvent } from '../events.ts';
import { num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import {
	createGameState,
	createRunState,
	SEATS,
	type GameState,
	type PermanentState,
	type RunState,
	type SeatId,
} from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { ticksUntilCoachSigns } from './index.ts';

const MINUTE = 60 * TICKS_PER_SECOND;

function change(
	state: GameState,
	run: Partial<RunState>,
	permanent: Partial<PermanentState> = {},
): GameState {
	return {
		...state,
		run: { ...state.run, ...run },
		permanent: { ...state.permanent, ...permanent },
	};
}

function mustApply(state: GameState, command: Command) {
	const result = applyCommand(state, content, command);
	if (!result.ok) throw new Error(result.reason);
	return result;
}

function refusal(state: GameState, command: Command) {
	const result = applyCommand(state, content, command);
	return result.ok ? null : result.reason;
}

function deliver(state: GameState, event: GameEvent) {
	const { rules, events, deliver } = createEngine(content);
	rules.emit(event);
	return { state: deliver(state), events: events.slice(1) };
}

/** From inside the rules, as when a run ends by itself. A player's command would end the idle time. */
function ascend(state: GameState): GameState {
	const { rules, deliver } = createEngine(content);
	const next = rules.apply(state, { type: 'ascend' });
	if (typeof next === 'string') throw new Error(next);
	return deliver(next);
}

function winCup(state: GameState) {
	const won = change(state, { cupsWon: state.run.cupsWon + 1 });
	return deliver(won, { type: 'cupWon', cupId: null, circuit: 1 });
}

const quiet = (state: GameState, ticks: number): GameState => ({
	...state,
	session: {
		...state.session,
		idleTicks: ticks,
		range: { ...state.session.range, ticksSinceShot: ticks },
	},
});

const aliasIds = (state: GameState, seat: SeatId) =>
	state.run.offers[seat].map(({ aliasId }) => aliasId);

const fourRecruits = change(
	samples.fullTeam,
	{
		recruits: { ...samples.fullTeam.run.recruits, leader: null },
		player: { seat: 'leader', isIn: true },
	},
	{ subOutUnlocked: false, coachUnlocked: false, coachEnabled: false },
);

describe('offers', () => {
	it('appear once for each seat that opens, with three different aliases of its role', () => {
		expect(advance(samples.start, content, 5).state.run.offers.entry).toEqual([]);

		const opened = advance(fourRecruits, content, 1).state;
		const offered = aliasIds(opened, 'leader');
		expect(new Set(offered).size).toBe(3);
		for (const id of offered) expect(content.aliases.get(id)?.role).toBe('leader');
		expect(advance(opened, content, 20).state.run.offers).toEqual(opened.run.offers);
	});

	it('offers well known aliases more often', () => {
		const counts = { 1: 0, 2: 0, 3: 0 };
		for (let run = 0; run < 300; run++) {
			const state = change(createGameState(`seed ${run}`), {}, { ascensions: 1 });
			for (const id of aliasIds(advance(state, content, 1).state, 'entry')) {
				counts[content.aliases.get(id)!.tier]++;
			}
		}
		expect(counts[1]).toBeGreaterThan(counts[2]);
		expect(counts[2]).toBeGreaterThan(counts[3]);
	});
});

describe('signing', () => {
	it('charges the price of the seat in the first run', () => {
		const rich = change(samples.aiming, { money: num(20_000) });
		const { state, events } = mustApply(rich, { type: 'signRecruit', seat: 'entry', offer: 1 });
		expect(state.run.money.toNumber()).toBe(8000);
		expect(state.run.recruits.entry).toEqual({
			...rich.run.offers.entry[1],
			caliber: 1000,
			trainingLevel: 1,
		});
		expect(state.run.offers.entry).toEqual(rich.run.offers.entry);
		expect(events).toEqual([{ type: 'recruitSigned', seat: 'entry' }]);
	});

	it('refuses what is closed, too expensive or not on offer', () => {
		const sign = (state: GameState, seat: SeatId, offer = 0) =>
			refusal(state, { type: 'signRecruit', seat, offer });
		expect(sign(samples.aiming, 'support')).toBe('locked');
		expect(sign(samples.aiming, 'entry')).toBe('too-expensive');
		expect(sign(samples.newTeam, 'entry', 3)).toBe('unavailable');
		expect(sign(samples.fullTeam, 'entry')).toBe('unavailable');
	});

	it('unlocks subbing out and the Coach with the first full team only', () => {
		const opened = advance(fourRecruits, content, 1).state;
		const { state, events } = mustApply(opened, { type: 'signRecruit', seat: 'leader', offer: 0 });
		expect(events.map(({ type }) => type)).toEqual(['recruitSigned', 'firstTeamCompleted']);
		expect(state.permanent).toMatchObject({
			subOutUnlocked: true,
			coachUnlocked: true,
			coachEnabled: false,
		});
		expect(state.run.player.isIn).toBe(true);

		const later = mustApply(samples.newTeam, { type: 'signCoachPicks' });
		expect(later.events.filter(({ type }) => type === 'recruitSigned')).toHaveLength(5);
		expect(later.events.some(({ type }) => type === 'firstTeamCompleted')).toBe(false);
	});

	it('lets a late recruit join at the level of the team', () => {
		const opened = advance(fourRecruits, content, 1).state;
		const { state } = mustApply(opened, { type: 'signRecruit', seat: 'leader', offer: 0 });
		expect(state.run.recruits.leader?.caliber).toBe(1200);
	});
});

describe('the Coach', () => {
	it('signs the whole team for free after ten quiet seconds', () => {
		expect(ticksUntilCoachSigns(samples.newTeam)).toBe(10 * TICKS_PER_SECOND);
		const waiting = advance(samples.newTeam, content, 10 * TICKS_PER_SECOND).state;
		expect(waiting.run.recruits.entry).toBeNull();
		const { run } = advance(waiting, content, 1).state;
		expect(SEATS.every((seat) => run.recruits[seat])).toBe(true);
	});

	it('signs at once when the last run ended by itself while nobody played', () => {
		const next = ascend(quiet(samples.lateGame, 10 * MINUTE));
		const { run } = advance(next, content, 1).state;
		expect(SEATS.every((seat) => run.recruits[seat])).toBe(true);
	});

	it('waits while the player holds to fire, and signs once the shots stop', () => {
		const holding = (ticksSinceShot: number): GameState => {
			const { session } = samples.newTeam;
			const range = { ...session.range, heldAim: { x: 80, y: 50 }, ticksSinceShot };
			return {
				...samples.newTeam,
				session: { ...samples.newTeam.session, idleTicks: MINUTE, range },
			};
		};
		expect(ticksUntilCoachSigns(holding(5))).toBe(10 * TICKS_PER_SECOND - 5);
		expect(ticksUntilCoachSigns(holding(MINUTE))).toBe(0);
	});

	it('waits again after a command, and never signs before he arrives', () => {
		const later = advance(samples.newTeam, content, 90).state;
		const starred = mustApply(later, { type: 'starAlias', seat: 'entry', aliasId: 'alias-001' });
		expect(ticksUntilCoachSigns(starred.state)).toBe(10 * TICKS_PER_SECOND);

		const rich = change(samples.aiming, { money: num(1e9) });
		expect(ticksUntilCoachSigns(rich)).toBeNull();
		expect(refusal(rich, { type: 'signCoachPicks' })).toBe('locked');
		expect(refusal(samples.fullTeam, { type: 'signCoachPicks' })).toBe('unavailable');
	});
});

describe('a new run', () => {
	it('clears the team and offers a new one at once, without the aliases of the last one', () => {
		const next = ascend(samples.readyToAscend);
		const before = SEATS.map((seat) => samples.readyToAscend.run.recruits[seat]!.aliasId);
		expect(next.run.recruits).toEqual(createRunState().recruits);
		expect(next.permanent.lastRunAliases).toEqual(before);
		for (const seat of SEATS) {
			expect(aliasIds(next, seat)).toHaveLength(3);
			for (const id of aliasIds(next, seat)) expect(before).not.toContain(id);
		}
	});

	it('always offers a starred alias once, even right after a run with it', () => {
		const aliasId = samples.readyToAscend.run.recruits.sniper!.aliasId;
		const star: Command = { type: 'starAlias', seat: 'sniper', aliasId };
		const offered = aliasIds(ascend(mustApply(samples.readyToAscend, star).state), 'sniper');
		expect(offered.filter((id) => id === aliasId)).toHaveLength(1);
		expect(offered).toHaveLength(3);
	});

	it('only stars aliases with the right role', () => {
		const star = (aliasId: string) =>
			refusal(samples.start, { type: 'starAlias', seat: 'entry', aliasId });
		expect(star('alias-007')).toBe('unknown-id');
		expect(star('alias-999')).toBe('unknown-id');
		const { state } = mustApply(samples.lateGame, {
			type: 'starAlias',
			seat: 'sniper',
			aliasId: null,
		});
		expect(state.permanent.starredAliases.sniper).toBeNull();
	});
});

describe('subbing', () => {
	it('works at any time once unlocked, and remembers the seat', () => {
		const { state } = mustApply(samples.fullTeam, { type: 'subIn', seat: 'rifler' });
		expect(state.run.player).toEqual({ seat: 'rifler', isIn: true });
		expect(refusal(state, { type: 'subIn', seat: 'rifler' })).toBe('unavailable');
		expect(mustApply(state, { type: 'subIn', seat: 'entry' }).state.run.player.seat).toBe('entry');

		const out = mustApply(state, { type: 'subOut' }).state;
		expect(out.run.player).toEqual({ seat: 'rifler', isIn: false });
		expect(refusal(out, { type: 'subOut' })).toBe('unavailable');
	});

	it('is locked until the first team is full', () => {
		expect(refusal(samples.twoRecruits, { type: 'subOut' })).toBe('locked');
		expect(refusal(samples.twoRecruits, { type: 'subIn', seat: 'entry' })).toBe('locked');
		const away = advance(quiet(samples.twoRecruits, MINUTE), content, 1).state;
		expect(away.run.player.isIn).toBe(true);
	});

	it('takes the player out after a minute without a shot', () => {
		const state = samples.readyToAscend;
		const playsOn = advance(quiet(state, MINUTE - 1), content, 1).state;
		expect(playsOn.run.player.isIn).toBe(true);
		const stops = advance(quiet(state, MINUTE), content, 1).state;
		expect(stops.run.player).toEqual({ seat: 'sniper', isIn: false });
	});

	it('leaves a player in who only holds to fire', () => {
		const { session } = samples.readyToAscend;
		const range = { ...session.range, heldAim: { x: 80, y: 50 }, ticksSinceShot: 5 };
		const holding = {
			...samples.readyToAscend,
			session: { ...samples.readyToAscend.session, idleTicks: 2 * MINUTE, range },
		};
		expect(advance(holding, content, 1).state.run.player.isIn).toBe(true);
	});

	it('gives a player who subs in a new minute to start shooting', () => {
		const back = mustApply(quiet(samples.fullTeam, MINUTE), { type: 'subIn', seat: 'entry' });
		expect(advance(back.state, content, 10).state.run.player.isIn).toBe(true);
	});
});

describe('Caliber', () => {
	it('rises for everyone with each cup, and reports each new rank', () => {
		const one = winCup(samples.twoRecruits);
		expect(one.state.run.recruits.entry!.caliber).toBeGreaterThan(1100);
		expect(one.state.run.recruits.support!.caliber).toBe(one.state.run.recruits.entry!.caliber);
		expect(one.state.run.recruits.rifler).toBeNull();
		expect(one.events).toEqual([
			{ type: 'rankReached', seat: 'entry', rank: 'regular' },
			{ type: 'rankReached', seat: 'support', rank: 'regular' },
		]);
	});
});
