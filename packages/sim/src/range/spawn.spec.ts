import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState } from '../state.ts';
import { advance } from '../tick.ts';
import { AIM_MODES, RANGE_HEIGHT, RANGE_WIDTH, STARTING_TARGETS } from './numbers.ts';
import { withRange, type AimMode, type Target } from './state.ts';

const filled = (state: GameState): GameState => ({
	...state,
	run: { ...state.run, upgradeLevels: { ...state.run.upgradeLevels, 'extra-targets': 4 } },
});
const inMode = (mode: AimMode, state: GameState = samples.start) => withRange(state, { mode });

/** Every tick of the next minutes. */
function watch(start: GameState, ticks = 2000): GameState[] {
	const states: GameState[] = [];
	for (let state = start; states.length < ticks; states.push(state)) {
		state = advance(state, content, 1).state;
	}
	return states;
}

const box = ({ body, bodyRadius, head }: Target) => ({
	left: body.x - bodyRadius,
	right: body.x + bodyRadius,
	top: head ? head.center.y - head.radius : body.y - bodyRadius,
	bottom: body.y + bodyRadius,
});

const overlap = (a: Target, b: Target) => {
	const [first, second] = [box(a), box(b)];
	return (
		first.left < second.right &&
		second.left < first.right &&
		first.top < second.bottom &&
		second.top < first.bottom
	);
};

describe('targets', () => {
	it.each(['mouse', 'touch', 'lanes'] as const)('fit in the range without overlap: %s', (mode) => {
		let most = 0;
		for (const { session } of watch(inMode(mode, filled(samples.start)))) {
			const { targets } = session.range;
			most = Math.max(most, targets.length);
			for (const [index, target] of targets.entries()) {
				const { left, right, top, bottom } = box(target);
				expect(Math.min(left, top)).toBeGreaterThanOrEqual(0);
				expect(right).toBeLessThanOrEqual(RANGE_WIDTH);
				expect(bottom).toBeLessThanOrEqual(RANGE_HEIGHT);
				expect(targets.slice(index + 1).some((other) => overlap(target, other))).toBe(false);
			}
		}
		expect(most).toBe(AIM_MODES[mode].maxTargets);
	});

	it.each(['mouse', 'touch', 'lanes'] as const)('starts a run with one target: %s', (mode) => {
		let most = 0;
		for (const { session } of watch(inMode(mode))) {
			most = Math.max(most, session.range.targets.length);
		}
		expect(most).toBe(STARTING_TARGETS);
	});

	it('are larger on touch screens and have no head in lanes', () => {
		const first = (mode: AimMode) => watch(inMode(mode), 1)[0]!.session.range.targets[0];
		expect(first('mouse')).toMatchObject({ bodyRadius: 7, head: { radius: 3 }, lane: null });
		expect(first('touch')).toMatchObject({ bodyRadius: 10.5, head: { radius: 4.5 } });
		expect(first('lanes')).toMatchObject({ head: null, lane: expect.any(Number) as number });
	});

	it('leave after their time without costing the streak', () => {
		const states = watch(withRange(inMode('mouse'), { streak: 9 }), 30);
		const seen = states.filter(({ session }) => session.range.targets.some(({ id }) => id === 1));
		expect(seen).toHaveLength(20);
		expect(states.at(-1)!.session.range.streak).toBe(9);
	});

	it('come at most 2.5 times a second, however fast they are hit', () => {
		let state = samples.aiming;
		const firstId = state.session.range.nextTargetId;
		for (let tick = 0; tick < 1000; tick++) {
			state = advance(state, content, 1).state;
			for (const target of state.session.range.targets) {
				const result = applyCommand(state, content, { type: 'shoot', aim: target.body });
				if (result.ok) state = result.state;
			}
		}
		expect(state.session.range.nextTargetId - firstId).toBe(250);
	});

	it('disappear while the player is out', () => {
		const { targets } = samples.aiming.session.range;
		const state = advance(withRange(samples.fullTeam, { targets }), content, 50).state;
		expect(state.session.range.targets).toEqual([]);
	});

	it('are cleared by another way to aim, but not by choosing the same again', () => {
		const { aiming } = samples;
		const countAfter = (mode: AimMode) => {
			const result = applyCommand(aiming, content, { type: 'setAimMode', mode });
			return result.ok ? result.state.session.range.targets.length : null;
		};
		expect(countAfter('mouse')).toBe(2);
		expect(countAfter('touch')).toBe(0);
	});

	it('replaces about a quarter of headed bots at Bonus 5', () => {
		const start: GameState = {
			...samples.start,
			run: {
				...samples.start.run,
				upgradeLevels: { 'extra-targets': 4, 'bonus-bots': 5 },
			},
		};
		const seen: Target[] = [];
		const ids = new Set<number>();
		for (let state = start, tick = 0; tick < 4000; tick++) {
			state = advance(state, content, 1).state;
			for (const target of state.session.range.targets) {
				if (ids.has(target.id)) continue;
				ids.add(target.id);
				seen.push(target);
			}
		}
		const headed = seen.filter(({ type }) => type !== 'plate');
		const share = headed.filter(({ bonus }) => bonus).length / headed.length;
		expect(share).toBeGreaterThan(0.15);
		expect(share).toBeLessThan(0.35);
		expect(seen.filter(({ type }) => type === 'plate').every(({ bonus }) => !bonus)).toBe(true);
	});
});
