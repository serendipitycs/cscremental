import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content } from '../content.fixture.ts';
import type { GameEvent } from '../events.ts';
import { num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState, RunState } from '../state.ts';
import { advance } from '../tick.ts';
import { RANGE } from './numbers.ts';
import { withRange, type RangeState } from './state.ts';

const { start, aiming } = samples;
const EMPTY = { x: 5, y: 5 };
/** Both belong to the target at (40, 60) in the `aiming` sample. */
const BODY = { x: 40, y: 60 };
const HEAD = { x: 40, y: 50 };

function send(state: GameState, command: Command) {
	const result = applyCommand(state, content, command);
	if (!result.ok) throw new Error(result.reason);
	return result;
}

const refusal = (state: GameState, command: Command) => {
	const result = applyCommand(state, content, command);
	return result.ok ? null : result.reason;
};

const withRun = (state: GameState, run: Partial<RunState>): GameState => ({
	...state,
	run: { ...state.run, ...run },
});

/** One target in front of a player without upgrades, so a body hit pays 1. */
const beginner = (range: Partial<RangeState> = {}) =>
	withRange(start, { targets: aiming.session.range.targets.slice(0, 1), ...range });

const eventsOf = <T extends GameEvent['type']>(events: readonly GameEvent[], type: T) =>
	events.filter((event): event is Extract<GameEvent, { type: T }> => event.type === type);

describe('shoot', () => {
	it('pays double for a headshot and removes the target', () => {
		const body = send(beginner(), { type: 'shoot', aim: BODY });
		expect(body.state.run.money.toNumber()).toBe(1);
		expect(body.state.session.range.targets).toEqual([]);
		expect(body.events).toEqual([
			{
				type: 'targetHit',
				targetId: 1,
				zone: 'body',
				completes: null,
				pay: num(1),
				streak: 1,
				focusGain: 0.025,
				focus: 0.025,
			},
		]);
		const head = send(beginner(), { type: 'shoot', aim: HEAD });
		expect(head.state.run.money.toNumber()).toBe(2);
	});

	it('pays 2.5% more for each earlier hit in a row, up to 50%', () => {
		const payAt = (streak: number) => {
			const { state } = send(beginner({ streak }), { type: 'shoot', aim: BODY });
			return [state.run.money.toNumber(), state.session.range.streak];
		};
		expect(payAt(10)).toEqual([1.25, 11]);
		expect(payAt(20)).toEqual([1.5, 20]);
	});

	it('halves the streak on a miss', () => {
		const { state, events } = send(beginner({ streak: 15 }), { type: 'shoot', aim: EMPTY });
		expect(state.session.range).toMatchObject({ streak: 7, ammo: RANGE.magazineSize - 1 });
		expect(state.run.money.toNumber()).toBe(0);
		expect(events).toEqual([{ type: 'shotMissed', aim: EMPTY }]);
	});

	it('leaves a target standing until it has taken every hit', () => {
		const [target] = beginner().session.range.targets;
		const plate = { ...target!, hitsLeft: 3 };
		const { state } = send(beginner({ targets: [plate] }), { type: 'shoot', aim: BODY });
		expect(state.session.range.targets).toEqual([{ ...plate, hitsLeft: 2 }]);
	});

	it('counts a tap just outside a target as a body hit, on touch screens only', () => {
		const aim = { x: BODY.x + 9, y: BODY.y };
		const aboveHead = { x: HEAD.x, y: HEAD.y - 5 };
		const shoot = (mode: RangeState['mode'], where = aim) =>
			send(beginner({ mode }), { type: 'shoot', aim: where }).events[0];
		expect(shoot('mouse')).toMatchObject({ type: 'shotMissed' });
		expect(shoot('touch')).toMatchObject({ type: 'targetHit', zone: 'body' });
		expect(shoot('touch', aboveHead)).toMatchObject({ type: 'targetHit', zone: 'body' });
	});

	it('counts a near miss on the head once Hitbox is bought', () => {
		const nearHead = { x: HEAD.x, y: HEAD.y - 3.5 };
		expect(send(beginner(), { type: 'shoot', aim: nearHead }).events[0]).toMatchObject({
			type: 'shotMissed',
		});
		const forgiven = withRun(beginner(), { upgradeLevels: { 'forgiving-hitbox': 3 } });
		expect(send(forgiven, { type: 'shoot', aim: nearHead }).events[0]).toMatchObject({
			type: 'targetHit',
			zone: 'head',
		});
	});

	it('counts a farther miss once Hitbox reaches level 5', () => {
		const farHead = { x: HEAD.x, y: HEAD.y - 4.2 };
		const level3 = withRun(beginner(), { upgradeLevels: { 'forgiving-hitbox': 3 } });
		expect(send(level3, { type: 'shoot', aim: farHead }).events[0]).toMatchObject({
			type: 'shotMissed',
		});
		const level5 = withRun(beginner(), { upgradeLevels: { 'forgiving-hitbox': 5 } });
		expect(send(level5, { type: 'shoot', aim: farHead }).events[0]).toMatchObject({
			type: 'targetHit',
			zone: 'head',
		});
	});

	it('pays double for a bonus bot, on a body hit and on a headshot', () => {
		const [target] = beginner().session.range.targets;
		const bonus = beginner({ targets: [{ ...target!, bonus: true }] });
		expect(send(bonus, { type: 'shoot', aim: BODY }).state.run.money.toNumber()).toBe(2);
		expect(send(bonus, { type: 'shoot', aim: HEAD }).state.run.money.toNumber()).toBe(4);
	});

	it('hits the target in a lane, wherever in the lane the shot goes', () => {
		const [target] = beginner().session.range.targets;
		const state = beginner({ mode: 'lanes', targets: [{ ...target!, head: null, lane: 1 }] });
		const shoot = (aim: { lane: number } | { x: number; y: number }) =>
			send(state, { type: 'shoot', aim }).events[0]?.type;
		expect(shoot({ lane: 1 })).toBe('targetHit');
		expect(shoot({ x: 60, y: 5 })).toBe('targetHit');
		expect(shoot({ lane: 2 })).toBe('shotMissed');
	});

	it('refuses aims that mean nothing, and shots while the player is out', () => {
		for (const aim of [{ lane: 1 }, { x: NaN, y: 0 }]) {
			expect(refusal(beginner(), { type: 'shoot', aim })).toBe('unavailable');
		}
		const lanes = beginner({ mode: 'lanes' });
		expect(refusal(lanes, { type: 'shoot', aim: { lane: 5 } })).toBe('unavailable');
		expect(refusal(samples.fullTeam, { type: 'shoot', aim: BODY })).toBe('unavailable');
	});
});

describe('reloading', () => {
	it('takes two seconds and refuses shots meanwhile', () => {
		const reloading = send(beginner({ ammo: 0 }), { type: 'shoot', aim: BODY });
		expect(reloading.events).toEqual([]);
		expect(refusal(reloading.state, { type: 'shoot', aim: BODY })).toBe('unavailable');
		expect(refusal(reloading.state, { type: 'reload' })).toBe('unavailable');

		const almost = advance(reloading.state, content, 19).state;
		expect(almost.session.range).toMatchObject({ ammo: 0, reloadTicksLeft: 1 });
		const done = advance(almost, content, 1).state;
		expect(done.session.range).toMatchObject({ ammo: 10, reloadTicksLeft: null });
	});

	it('is possible with bullets left, but not with a full magazine', () => {
		const { state } = send(beginner({ ammo: 4 }), { type: 'reload' });
		expect(state.session.range.reloadTicksLeft).toBe(20);
		expect(refusal(beginner(), { type: 'reload' })).toBe('unavailable');
	});

	it('never stops the player with Auto-Reload', () => {
		const lastBullet = withRange(aiming, { ammo: 1 });
		const { state } = send(lastBullet, { type: 'shoot', aim: BODY });
		expect(state.session.range).toMatchObject({ ammo: 10, reloadTicksLeft: null });
	});

	it('ends at once when Auto-Reload is bought during it', () => {
		const state = withRun(beginner({ ammo: 0, reloadTicksLeft: 15 }), { money: num(250) });
		const bought = send(state, { type: 'buyAimUpgrade', aimUpgradeId: 'auto-reload' }).state;
		expect(advance(bought, content, 1).state.session.range).toMatchObject({
			ammo: 10,
			reloadTicksLeft: null,
		});
	});
});

describe('holdFire', () => {
	const hold: Command = { type: 'holdFire', aim: EMPTY };
	const shots = (events: readonly GameEvent[]) =>
		eventsOf(events, 'shotMissed').length + eventsOf(events, 'targetHit').length;

	it('shoots at the fire rate until the player lets go', () => {
		const held = send(aiming, hold).state;
		// 1.4 shots per second, times 1.5 from Hold to Fire.
		const { state, events } = advance(held, content, 990);
		expect(shots(events)).toBe(207);
		const released = send(state, { type: 'holdFire', aim: null }).state;
		expect(shots(advance(released, content, 100).events)).toBe(0);
	});

	it('waits a full interval after a shot by hand, so clicking adds nothing', () => {
		let state = send(aiming, hold).state;
		state = advance(state, content, 4).state;
		state = send(state, { type: 'shoot', aim: EMPTY }).state;
		expect(shots(advance(state, content, 4).events)).toBe(0);
		expect(shots(advance(state, content, 5).events)).toBe(1);
	});

	it('stops when a new run takes the upgrade away, even if the player never lets go', () => {
		const held = send(aiming, hold).state;
		const newRun = { ...held, run: samples.start.run };
		const { state, events } = advance(newRun, content, 100);
		expect(state.session.range.heldAim).toEqual(EMPTY);
		expect(shots(events)).toBe(0);
	});

	it('needs its upgrade, but letting go always works', () => {
		expect(refusal(start, hold)).toBe('locked');
		expect(refusal(start, { type: 'holdFire', aim: null })).toBeNull();
	});
});

describe('buyAimUpgrade', () => {
	const buy = (aimUpgradeId: string): Command => ({ type: 'buyAimUpgrade', aimUpgradeId });

	it('charges a growing price and raises the pay per hit', () => {
		let state = withRun(beginner(), { money: num(30) });
		state = send(state, buy('hit-pay')).state;
		expect(state.run.money.toNumber()).toBe(20);
		state = send(state, buy('hit-pay')).state;
		expect(state.run.money.toNumber()).toBeCloseTo(5.4);
		const { events } = send(state, { type: 'shoot', aim: BODY });
		expect(eventsOf(events, 'targetHit')[0]?.pay.toNumber()).toBeCloseTo(1.31 ** 2);
	});

	it('says why it refuses', () => {
		const rich = withRun(start, { money: num(1e9) });
		expect(refusal(rich, buy('ghost'))).toBe('unknown-id');
		expect(refusal(rich, buy('hold-to-fire'))).toBe('locked');
		expect(refusal(start, buy('hit-pay'))).toBe('too-expensive');
		expect(refusal(withRun(aiming, { money: num(1e9) }), buy('auto-reload'))).toBe('max-level');
	});
});
