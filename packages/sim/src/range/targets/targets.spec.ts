import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../commands.ts';
import { content } from '../../content.fixture.ts';
import type { GameEvent } from '../../events.ts';
import { samples } from '../../samples.fixture.ts';
import type { GameState } from '../../state.ts';
import { advance } from '../../tick.ts';
import { focusBonus } from '../index.ts';
import { AIM_MODES, LANES, RANGE_HEIGHT, RANGE_WIDTH } from '../numbers.ts';
import { withRange, type Aim, type AimMode, type RangeState, type Target } from '../state.ts';

const { start, targetTypes } = samples;
type Hit = Extract<GameEvent, { type: 'targetHit' }>;
const MODES = ['mouse', 'touch', 'lanes'] as const;

const withTree = (state: GameState, treeLevels: Record<string, number>): GameState => ({
	...state,
	permanent: { ...state.permanent, treeLevels },
});
const ALL = { plates: 1, pairs: 1, runners: 1 };
/** Every type is open, the range is full, and nothing has appeared yet. */
const inMode = (mode: AimMode, treeLevels = ALL) =>
	withRange(
		{
			...withTree(start, treeLevels),
			run: { ...start.run, upgradeLevels: { 'extra-targets': 4 } },
		},
		{ mode },
	);

/** The state after every tick. */
function watch(from: GameState, ticks: number): GameState[] {
	const states: GameState[] = [];
	for (let state = from; states.length < ticks; states.push(state)) {
		state = advance(state, content, 1).state;
	}
	return states;
}

/** Every target that appeared, as it was at first. */
function appeared(from: GameState, ticks: number): Target[] {
	const seen = new Map<number, Target>();
	for (const { session } of watch(from, ticks)) {
		for (const target of session.range.targets) {
			if (!seen.has(target.id)) seen.set(target.id, target);
		}
	}
	return [...seen.values()];
}

function shoot(state: GameState, aim: Aim): { state: GameState; hit: Hit | null } {
	const result = applyCommand(state, content, { type: 'shoot', aim });
	if (!result.ok) throw new Error(result.reason);
	const hit = result.events.find((event): event is Hit => event.type === 'targetHit');
	return { state: result.state, hit: hit ?? null };
}

/** One type from the sample, without a streak or any Focus. */
function only(type: Target['type'], range: Partial<RangeState> = {}): GameState {
	const targets = targetTypes.session.range.targets.filter((target) => target.type === type);
	return withRange(withTree(start, ALL), { targets, spawnTicksLeft: 1000, ...range });
}

const boxOf = ({ body, bodyRadius, head }: Target) => ({
	left: body.x - bodyRadius,
	right: body.x + bodyRadius,
	top: head ? head.center.y - head.radius : body.y - bodyRadius,
	bottom: body.y + bodyRadius,
});

function overlap(a: Target, b: Target): boolean {
	const [first, second] = [boxOf(a), boxOf(b)];
	return (
		first.left < second.right &&
		second.left < first.right &&
		first.top < second.bottom &&
		second.top < first.bottom
	);
}

describe('which targets appear', () => {
	it('stays exactly the same until the tree unlocks another type', () => {
		const standardOnly = {
			...content,
			targets: new Map([...content.targets].filter(([id]) => id === 'standard')),
		};
		const states = watch(start, 2000);
		let state = start;
		for (let tick = 0; tick < 2000; tick++) state = advance(state, standardOnly, 1).state;
		expect(states.at(-1)).toEqual(state);
		expect(new Set(appeared(start, 2000).map(({ type }) => type))).toEqual(new Set(['standard']));
	});

	it('keeps other types coming while a pair needs a second place', () => {
		const targets = appeared(withTree(start, ALL), 2000);
		expect(targets.length).toBeGreaterThan(10);
		expect(targets.every(({ type }) => type !== 'pair')).toBe(true);
	});

	it.each(MODES)('replaces about one in six with each type: %s', (mode) => {
		const targets = appeared(inMode(mode), 30_000);
		const share = (type: Target['type'], perPair = 1) =>
			targets.filter((target) => target.type === type).length / perPair;
		const all = targets.length - share('pair', 2);
		expect(share('plate') / all).toBeCloseTo(0.16, 1);
		expect(share('pair', 2) / all).toBeCloseTo(0.16, 1);
		expect(share('runner') / all).toBeCloseTo(0.16, 1);
		expect(share('standard') / all).toBeCloseTo(0.52, 1);
	});

	it.each(MODES)('never overlap, not even with a runner: %s', (mode) => {
		for (const { session } of watch(inMode(mode), 10_000)) {
			const { targets } = session.range;
			expect(targets.length).toBeLessThanOrEqual(AIM_MODES[mode].maxTargets);
			for (const [index, target] of targets.entries()) {
				expect(targets.slice(index + 1).some((other) => overlap(target, other))).toBe(false);
				const { left, right, top, bottom } = boxOf(target);
				expect(top).toBeGreaterThanOrEqual(0);
				expect(bottom).toBeLessThanOrEqual(RANGE_HEIGHT);
				if (target.type === 'runner') continue;
				expect(left).toBeGreaterThanOrEqual(0);
				expect(right).toBeLessThanOrEqual(RANGE_WIDTH);
			}
		}
	});

	it.each(MODES)('counts every hit a target needs towards the 2.5 per second: %s', (mode) => {
		let state = inMode(mode);
		let hits = 0;
		for (let tick = 0; tick < 5000; tick++) {
			state = withRange(advance(state, content, 1).state, { ammo: 10, reloadTicksLeft: null });
			for (const { hitsLeft } of state.session.range.targets) hits += hitsLeft;
			// As if someone hit everything the moment it appears.
			state = withRange(state, { targets: [] });
		}
		expect(hits).toBeLessThanOrEqual(1250);
		expect(hits).toBeGreaterThan(1200);
	});
});

describe('a plate', () => {
	it('is large and still, has no head and stays twice as long', () => {
		const { targets } = content;
		const plate = appeared(inMode('mouse', { ...ALL, pairs: 0, runners: 0 }), 500).find(
			({ type }) => type === 'plate',
		);
		expect(plate).toMatchObject({ bodyRadius: 12, head: null, speed: 0, hitsLeft: 3 });
		expect(plate?.lifeTicks).toBe(targets.get('standard')!.seconds * 2 * 10);
	});

	it('fills three times as much with the last hit, but pays like three body hits', () => {
		const targets = only('plate').session.range.targets.map((one) => ({ ...one, hitsLeft: 3 }));
		let state = only('plate', { targets });
		const hits: Hit[] = [];
		for (let count = 0; count < 3; count++) {
			// Without the streak, so that only the type makes a difference.
			const shot = shoot(withRange(state, { streak: 0, focusTicksOwed: 0 }), { x: 25, y: 50 });
			hits.push(shot.hit!);
			state = shot.state;
		}
		expect(hits.map(({ completes }) => completes)).toEqual([null, null, 'plate']);
		expect(hits.map(({ focusGain }) => focusGain / 0.025)).toEqual([
			expect.closeTo(1),
			expect.closeTo(1),
			expect.closeTo(3),
		]);
		expect(hits.map(({ pay }) => pay.toNumber())).toEqual([1, 1, 1]);
		expect(state.session.range.targets).toEqual([]);
	});

	it('takes its lane key three times', () => {
		const [plate] = only('plate').session.range.targets;
		let state = only('plate', { mode: 'lanes', targets: [{ ...plate!, lane: 2, hitsLeft: 3 }] });
		for (const left of [2, 1]) {
			state = shoot(state, { lane: 2 }).state;
			expect(state.session.range.targets).toMatchObject([{ lane: 2, hitsLeft: left }]);
		}
		state = shoot(state, { lane: 2 }).state;
		expect(state.session.range).toMatchObject({ targets: [], streak: 3 });
	});
});

describe('a pair', () => {
	const FIRST = { x: 65, y: 60 };
	const SECOND = { x: 95, y: 40 };
	const SECOND_HEAD = { x: 95, y: 30 };

	/** Focus of both hits, counted in body hits without a streak. */
	function bothHits(waitTicks: number, change: Partial<RangeState> = {}, first: Aim = FIRST) {
		const long = only('pair').session.range.targets.map((one) => ({ ...one, lifeTicks: 100 }));
		const one = shoot(only('pair', { targets: long, ...change }), first);
		const later = waitTicks > 0 ? advance(one.state, content, waitTicks).state : one.state;
		const two = shoot(withRange(later, { streak: 0, focusTicksOwed: 0 }), SECOND);
		const focus = (one.hit!.focusGain + two.hit!.focusGain) / 0.025;
		return { focus, completes: two.hit!.completes, pay: two.hit!.pay.toNumber() };
	}

	it('fills like two headshots when both are hit within a second', () => {
		const quick = bothHits(0);
		expect(quick).toMatchObject({ completes: 'pair', pay: 1 });
		expect(quick.focus).toBeCloseTo(4);
		expect(bothHits(10).completes).toBe('pair');
		expect(bothHits(10).focus).toBeCloseTo(4);
		expect(bothHits(11).completes).toBeNull();
		expect(bothHits(11).focus).toBeCloseTo(2);
	});

	it('allows half a second more on touch screens', () => {
		expect(bothHits(15, { mode: 'touch', isTouch: true }).completes).toBe('pair');
		expect(bothHits(16, { mode: 'touch', isTouch: true }).completes).toBeNull();
	});

	it.each([
		[true, 15],
		[false, 10],
	])('allows as long in five lanes as the device does, with touch: %s', (isTouch, ticks) => {
		const set = applyCommand(start, content, { type: 'setAimMode', mode: 'lanes', isTouch });
		if (!set.ok) throw new Error(set.reason);
		const { mode, isTouch: taps } = set.state.session.range;
		const targets = only('pair').session.range.targets.map((one, lane) => ({ ...one, lane }));
		const completes = (wait: number) => {
			const long = targets.map((one) => ({ ...one, head: null, lifeTicks: 100 }));
			const first = shoot(only('pair', { mode, isTouch: taps, targets: long }), { lane: 0 });
			return shoot(advance(first.state, content, wait).state, { lane: 1 }).hit!.completes;
		};
		expect(completes(ticks)).toBe('pair');
		expect(completes(ticks + 1)).toBeNull();
	});

	it('fills no more for heads, and nothing extra for one half', () => {
		const state = only('pair');
		const first = shoot(state, { x: 65, y: 50 });
		const second = shoot(withRange(first.state, { streak: 0 }), SECOND_HEAD);
		expect(first.hit!.focusGain).toBeCloseTo(0.05);
		expect(second.hit!.focusGain).toBeCloseTo(0.05);
		expect(shoot(state, FIRST).hit!.focusGain).toBeCloseTo(0.025);
	});

	it.each(MODES)('appears together, in two lanes at once: %s', (mode) => {
		const pairs = appeared(inMode(mode, { ...ALL, plates: 0, runners: 0 }), 5000).filter(
			({ type }) => type === 'pair',
		);
		expect(pairs.length).toBeGreaterThan(10);
		for (const half of pairs) {
			const partner = pairs.find(({ id }) => id === half.partnerId)!;
			expect(partner.partnerId).toBe(half.id);
			expect(partner.ageTicks).toBe(half.ageTicks);
			if (mode === 'lanes') expect(partner.lane).not.toBe(half.lane);
		}
	});
});

describe('a runner', () => {
	/** Every place of the first runner until it left. */
	function run(mode: AimMode): Target[] {
		const [first] = appeared(inMode(mode), 2000).filter(({ type }) => type === 'runner');
		return watch(inMode(mode), 2000).flatMap(({ session }) =>
			session.range.targets.filter(({ id }) => id === first!.id),
		);
	}

	it('fills twice as much as a standard target and pays the same', () => {
		for (const [aim, zone, parts] of [
			[{ x: 130, y: 70 }, 'body', 2],
			[{ x: 130, y: 60 }, 'head', 4],
		] as const) {
			const { hit } = shoot(only('runner'), aim);
			expect(hit).toMatchObject({ zone, completes: null });
			expect(hit!.focusGain / 0.025).toBeCloseTo(parts);
			expect(hit!.pay.toNumber()).toBe(parts / 2);
		}
	});

	it.each([
		['mouse', 40],
		['touch', 26.8],
	] as const)('crosses the whole range at a steady speed: %s', (mode, perSecond) => {
		const places = run(mode);
		const steps = places.slice(1).map(({ body }, index) => body.x - places[index]!.body.x);
		for (const step of steps) expect(Math.abs(step)).toBeCloseTo(perSecond / 10);
		const xs = places.map(({ body }) => body.x);
		expect(Math.min(...xs)).toBeLessThan(0);
		expect(Math.max(...xs)).toBeGreaterThan(RANGE_WIDTH);
		for (const { body, head } of places) expect(head!.center.x).toBe(body.x);
	});

	it('visits every lane for the same time', () => {
		const lanes = run('lanes').map(({ lane }) => lane);
		const inOrder = [...new Set(lanes)];
		expect(inOrder).toHaveLength(LANES);
		expect([0, LANES - 1]).toContain(inOrder[0]);
		for (const lane of inOrder) {
			const ticks = lanes.filter((other) => other === lane).length;
			expect(Math.abs(ticks - 8)).toBeLessThanOrEqual(1);
		}
	});

	/** The next tick fires one held shot. */
	const holdAt = (heldAim: Aim, range: Partial<RangeState>) => {
		const { upgradeLevels } = samples.aiming.run;
		const state = only('runner', { heldAim, holdProgress: 0.99, ...range });
		return advance({ ...state, run: { ...state.run, upgradeLevels } }, content, 1).events;
	};

	it.each([40, -40])('takes a held shot at the head it shows, by mouse at speed %d', (speed) => {
		const [runner] = only('runner').session.range.targets;
		const { x, y } = runner!.head!.center;
		// The screen draws it up to half a step from where the rules have it.
		for (const offset of [-2, 0, 2]) {
			const events = holdAt({ x: x + offset, y }, { targets: [{ ...runner!, speed }] });
			expect(events).toMatchObject([{ type: 'targetHit', targetId: runner!.id, zone: 'head' }]);
		}
	});

	it.each([40, -40])('is hit wherever the screen may still show it, at speed %d', (speed) => {
		const [runner] = only('runner').session.range.targets;
		const { center, radius } = runner!.head!;
		const step = speed / 10;
		const state = only('runner', { targets: [{ ...runner!, speed }] });
		const at = (offset: number) => shoot(state, { x: center.x + offset, y: center.y }).hit?.zone;
		const edge = Math.sign(speed) * (radius - 0.1);
		expect(at(-step - edge)).toBe('head');
		expect(at(step / 2 + edge)).toBe('head');
		expect(at(-step - edge * 1.1)).toBeUndefined();
		expect(at(step / 2 + edge * 1.1)).toBeUndefined();
	});

	it('leaves a shot at a target right behind it to that target', () => {
		const [runner] = only('runner').session.range.targets;
		const { body, bodyRadius } = runner!;
		const behind = { x: body.x - bodyRadius * 2 - 2, y: body.y };
		const still = {
			...runner!,
			id: 99,
			type: 'standard' as const,
			body: behind,
			head: null,
			speed: 0,
			bonus: false,
		};
		const state = only('runner', { targets: [runner!, still] });
		expect(shoot(state, { x: behind.x + bodyRadius - 1, y: body.y }).hit?.targetId).toBe(99);
	});

	it('takes a held shot in the lane it shows, also when it is about to leave it', () => {
		const [runner] = only('runner').session.range.targets;
		// It enters lane 1 at an age of 8 ticks.
		const targets = [{ ...runner!, head: null, lane: 0, ageTicks: 7 }];
		const events = holdAt({ lane: 0 }, { mode: 'lanes', targets });
		expect(events).toMatchObject([{ type: 'targetHit', targetId: runner!.id }]);
	});

	it('is hit before a target that stands in the same lane', () => {
		const [runner] = only('runner').session.range.targets;
		const [plate] = only('plate').session.range.targets;
		const targets = [plate!, runner!].map((one) => ({ ...one, head: null, lane: 3 }));
		const { hit } = shoot(only('runner', { mode: 'lanes', targets }), { lane: 3 });
		expect(hit!.targetId).toBe(runner!.id);
	});

	it('allows wider misses than other targets, on touch screens only', () => {
		const beside = (type: Target['type'], x: number, mode: AimMode) =>
			shoot(only(type, { mode }), { x, y: type === 'runner' ? 70 : 30 }).hit !== null;
		// 3.5 outside the body. The runner may still show one step of 4 behind its place.
		expect(beside('runner', 115.5, 'touch')).toBe(true);
		expect(beside('standard', 129.5, 'touch')).toBe(false);
		expect(beside('runner', 115.5, 'mouse')).toBe(false);
	});
});

it('never raises the most that Focus adds', () => {
	const full = only('runner', { focus: 1, streak: 20 });
	const { state, hit } = shoot(full, { x: 130, y: 60 });
	expect(hit).toMatchObject({ focus: 1, focusGain: 0 });
	expect(focusBonus(state, content)).toBe(0.5);
});
