import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import * as income from '../income.ts';
import { num } from '../num.ts';
import { nextUint32, seedRng } from '../rng.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState } from '../state.ts';
import { advance } from '../tick.ts';
import { focusBonus } from './index.ts';
import { withRange } from './state.ts';

const { aiming } = samples;

/** How a person aims. `active` is the share of time they shoot. */
interface Player {
	readonly shotsPerSecond: number;
	readonly accuracy: number;
	readonly headshots: number;
	readonly active: number;
}

/** The players of the pacing model, already with Hold to Fire. */
const PLAYERS = {
	beginner: { shotsPerSecond: 1.5, accuracy: 0.7, headshots: 0.2, active: 0.7 },
	typical: { shotsPerSecond: 2.1, accuracy: 0.85, headshots: 0.35, active: 0.8 },
	expert: { shotsPerSecond: 2.5, accuracy: 0.95, headshots: 0.6, active: 0.9 },
} as const;

/** Plays for 20 minutes and returns the average Focus bar, without the first minute. */
function averageFocus(
	{ shotsPerSecond, accuracy, headshots, active }: Player,
	treeLevels: Record<string, number> = {},
): number {
	let rng = seedRng('player');
	const chance = (share: number) => {
		const roll = nextUint32(rng);
		rng = roll.rng;
		return roll.value / 2 ** 32 < share;
	};
	const permanent = { ...aiming.permanent, treeLevels };
	let state: GameState = withRange({ ...aiming, permanent }, { targets: [], streak: 0, focus: 0 });
	let shotsDue = 0;
	let sum = 0;
	for (let tick = 0; tick < 12_000; tick++) {
		state = advance(state, content, 1).state;
		if (tick >= 600) sum += state.session.range.focus;
		if (tick % 100 >= active * 100) continue;
		shotsDue = Math.min(shotsDue + shotsPerSecond / 10, 2);
		const target = state.session.range.targets[0];
		if (shotsDue < 1 || !target) continue;
		shotsDue--;
		const zone = (chance(headshots) && target.head?.center) || target.body;
		const aim = chance(accuracy) ? zone : { x: 0, y: 0 };
		const result = applyCommand(state, content, { type: 'shoot', aim });
		if (result.ok) state = result.state;
	}
	return sum / 11_400;
}

describe('the Focus bar', () => {
	it('settles at the levels that the pacing model expects', () => {
		expect(Math.abs(averageFocus(PLAYERS.beginner) - 0.5)).toBeLessThan(0.05);
		expect(Math.abs(averageFocus(PLAYERS.typical) - 0.8)).toBeLessThan(0.05);
		expect(averageFocus(PLAYERS.expert)).toBeGreaterThan(0.95);
	});

	it('fills more with only plates than without them, for beginner and typical players', () => {
		for (const player of [PLAYERS.beginner, PLAYERS.typical]) {
			expect(averageFocus(player, { plates: 1 })).toBeGreaterThan(averageFocus(player));
		}
	});

	it('fills twice as much for a headshot and never beyond full', () => {
		const focusAfter = (aim: { x: number; y: number }, focus: number) => {
			const state = withRange(aiming, { focus, streak: 0 });
			const result = applyCommand(state, content, { type: 'shoot', aim });
			return result.ok ? result.state.session.range.focus : null;
		};
		expect(focusAfter({ x: 40, y: 60 }, 0)).toBeCloseTo(0.025);
		expect(focusAfter({ x: 40, y: 50 }, 0)).toBeCloseTo(0.05);
		expect(focusAfter({ x: 40, y: 50 }, 0.99)).toBe(1);
	});

	it('is told with each hit, counting only what still fits in the bar', () => {
		const hitAt = (focus: number) => {
			const state = withRange(aiming, { focus, streak: 0 });
			const result = applyCommand(state, content, { type: 'shoot', aim: { x: 40, y: 50 } });
			const hit = result.ok ? result.events[0] : null;
			return hit?.type === 'targetHit' ? hit : null;
		};
		expect(hitAt(0.5)?.focusGain).toBeCloseTo(0.05);
		expect(hitAt(0.5)?.focus).toBeCloseTo(0.55);
		expect(hitAt(0.99)?.focusGain).toBeCloseTo(0.01);
		expect(hitAt(1)).toMatchObject({ focusGain: 0, focus: 1 });
	});

	it('is told for held shots too, although the bar drains in the same tick', () => {
		const held = withRange(aiming, {
			focus: 0.5,
			streak: 0,
			heldAim: { x: 40, y: 50 },
			holdProgress: 0.9,
			ticksSinceShot: 5,
		});
		const { state, events } = advance(held, content, 1);
		const hit = events.find((event) => event.type === 'targetHit');
		expect(hit?.focusGain).toBeCloseTo(0.05);
		expect(hit?.focus).toBe(state.session.range.focus);
		expect(hit?.focus).toBeLessThan(0.55);
	});

	it('empties within half a minute once the player stops, and adds nothing while they are out', () => {
		const full = withRange(aiming, { focus: 1 });
		expect(focusBonus(full, content)).toBe(0.5);
		expect(advance(full, content, 300).state.session.range.focus).toBe(0);
		const out = { ...full, run: { ...full.run, player: { ...full.run.player, isIn: false } } };
		expect(focusBonus(out, content)).toBe(0);
	});
});

describe('pay per hit next to Focus income', () => {
	afterEach(() => vi.restoreAllMocks());

	/** A body hit is worth 1 here. `focus` is the income from the Focus bar per second. */
	const payAfter = (focusTicksOwed: number, focus: number) => {
		vi.spyOn(income, 'incomePerSecond').mockReturnValue({ team: num(0), focus: num(focus) });
		const state = withRange(samples.start, {
			targets: aiming.session.range.targets,
			focusTicksOwed,
		});
		const result = applyCommand(state, content, { type: 'shoot', aim: { x: 40, y: 60 } });
		return result.ok ? result.state.run.money.toNumber() : null;
	};

	it('pays only what the hit is worth beyond Focus since the last one', () => {
		expect(payAfter(5, 0)).toBe(1);
		expect(payAfter(5, 0.5)).toBe(0.75);
		expect(payAfter(5, 100)).toBe(0);
	});

	it('counts at most three seconds, so a break costs little', () => {
		vi.spyOn(income, 'incomePerSecond').mockReturnValue({ team: num(0), focus: num(0.1) });
		const rested = advance(samples.start, content, 3000).state;
		expect(rested.session.range.focusTicksOwed).toBe(30);
		expect(payAfter(30, 0.1)).toBeCloseTo(0.7);
	});

	it('leaves what a hit cannot cover for the next, so hitting several at once pays no extra', () => {
		vi.spyOn(income, 'incomePerSecond').mockReturnValue({ team: num(0), focus: num(3) });
		const [target] = aiming.session.range.targets;
		let state = withRange(samples.start, {
			targets: [1, 2, 3].map((id) => ({ ...target!, id })),
			// Focus paid 1.5, and the three hits are worth 1, 1.025 and 1.05.
			focusTicksOwed: 5,
		});
		const pays: number[] = [];
		for (let shot = 0; shot < 3; shot++) {
			const result = applyCommand(state, content, { type: 'shoot', aim: { x: 40, y: 60 } });
			if (!result.ok) throw new Error(result.reason);
			pays.push(result.state.run.money.sub(state.run.money).toNumber());
			state = result.state;
		}
		expect(pays[0]).toBeCloseTo(0);
		expect(pays[1]).toBeCloseTo(0.525);
		expect(pays[2]).toBeCloseTo(1.05);
	});
});
