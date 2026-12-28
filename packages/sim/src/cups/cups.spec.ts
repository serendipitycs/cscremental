import { buildContent } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content, contentFiles } from '../content.fixture.ts';
import { createEngine } from '../engine.ts';
import { num } from '../num.ts';
import type { FeatureRules } from '../rules.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState, PermanentState, RunState } from '../state.ts';
import { cupBlocker, cupMultiplier, cupRules, nextCup } from './index.ts';

const withRun = (state: GameState, run: Partial<RunState>): GameState => ({
	...state,
	run: { ...state.run, ...run },
});
const withPermanent = (state: GameState, permanent: Partial<PermanentState>): GameState => ({
	...state,
	permanent: { ...state.permanent, ...permanent },
});
const withTicksSinceShot = (state: GameState, ticksSinceShot: number): GameState => ({
	...state,
	session: { ...state.session, range: { ...state.session.range, ticksSinceShot } },
});

/** Runs only the cup rules, so the player keeps shooting or not shooting. */
function play(state: GameState, ticks: number) {
	const { rules, events } = createEngine(content);
	let next = state;
	for (let tick = 0; tick < ticks; tick++) next = cupRules.onTick!(next, rules);
	return { state: next, events };
}

const enter = (state: GameState) => applyCommand(state, content, { type: 'enterCup' });

describe('entering a cup', () => {
	const ready = withRun(samples.twoRecruits, { activeCup: null, money: num('1e6') });

	it('charges the fee and starts the next cup', () => {
		const result = enter(ready);
		if (!result.ok) throw new Error(result.reason);
		expect(result.state.run.money.toNumber()).toBeCloseTo(6e4);
		expect(result.state.run.activeCup).toEqual({ elapsedTicks: 0 });
		expect(result.state.run.cupsWon).toBe(1);
	});

	it('refuses while a cup runs, without enough recruits, without the money and after the last', () => {
		const refusal = (run: Partial<RunState>) => enter(withRun(ready, run));
		expect(refusal({ activeCup: { elapsedTicks: 0 } })).toEqual({
			ok: false,
			reason: 'unavailable',
		});
		expect(refusal({ cupsWon: 2, money: num('1e9') })).toEqual({ ok: false, reason: 'locked' });
		expect(refusal({ money: num('9.3e5') })).toEqual({ ok: false, reason: 'too-expensive' });
		expect(cupBlocker(ready, content)).toBeNull();
		expect(enter(withRun(samples.readyToAscend, { circuit: 1 }))).toEqual({
			ok: false,
			reason: 'unavailable',
		});
	});

	it('uses every discount on the fee and the time', () => {
		const closer = { ...samples.fullTeam.run.recruits.entry!, traitId: 'closer' };
		const motivator = { ...closer, traitId: 'motivator' };
		const state = withPermanent(
			withRun(samples.fullTeam, {
				recruits: {
					entry: closer,
					support: closer,
					rifler: closer,
					sniper: motivator,
					leader: motivator,
				},
			}),
			{ treeLevels: { 'cheap-cups': 1 } },
		);
		const cup = nextCup(state, content)!;
		expect(cup.cupId).toBe('regional');
		expect(cup.fee.toNumber()).toBeCloseTo(1.6e8 * 0.9);
		expect(cup.ticks).toBe(Math.round(1800 * 0.95 ** 3));
	});
});

describe('playing a cup', () => {
	const shooting = withTicksSinceShot(samples.twoRecruits, 0);
	const resting = withTicksSinceShot(samples.twoRecruits, 1000);
	const { ticks } = nextCup(samples.twoRecruits, content)!;

	it('waits while the player does not shoot, and keeps the time already played', () => {
		expect(play(resting, 5000).state.run).toEqual(resting.run);
		expect(play(shooting, 10).state.run.activeCup).toEqual({ elapsedTicks: 430 });
	});

	it('needs nobody once subbing out is unlocked', () => {
		const later = withPermanent(resting, { subOutUnlocked: true });
		expect(nextCup(later, content)!.needsPlayer).toBe(false);
		expect(play(later, 10).state.run.activeCup).toEqual({ elapsedTicks: 430 });
	});

	it('is won after exactly its time', () => {
		const almost = play(shooting, ticks - 420 - 1);
		expect(almost.state.run.cupsWon).toBe(1);
		expect(almost.events).toEqual([]);

		const won = play(shooting, ticks - 420);
		expect(won.state.run).toMatchObject({ cupsWon: 2, activeCup: null });
		expect(won.events).toEqual([{ type: 'cupWon', cupId: 'trio-cup', circuit: 1 }]);
	});

	it('does nothing when no cup was entered', () => {
		expect(play(samples.fullTeam, 100)).toEqual({ state: samples.fullTeam, events: [] });
	});
});

describe('winning the last cup', () => {
	const final = withRun(samples.fullTeam, { cupsWon: 5, activeCup: { elapsedTicks: 1e6 } });

	it('completes the circuit and sets a new best', () => {
		const { state, events } = play(final, 1);
		expect(events).toEqual([
			{ type: 'cupWon', cupId: 'championship', circuit: 1 },
			{ type: 'circuitWon', circuit: 1, isNewBest: true, newCircuits: 1 },
		]);
		expect(state.permanent.bestCircuit).toBe(1);
		expect(nextCup(state, content)).toBeNull();
	});

	it('counts the win before other features hear of it, and leaves the circuit to them', () => {
		const heard: [string, RunState][] = [];
		const listener: FeatureRules<never> = {
			commands: {},
			onEvent: (state, { type }) => {
				heard.push([type, state.run]);
				return state;
			},
		};
		const start = withRun(final, { circuitStartTick: 1234 });
		const { rules, deliver } = createEngine(content, [listener]);
		deliver(cupRules.onTick!(start, rules));
		// Only these change. Caliber depends on `cupsWon`, and automatic ascending on the circuit.
		const run = { ...start.run, cupsWon: 6, activeCup: null };
		expect(heard).toEqual([
			['cupWon', run],
			['circuitWon', run],
		]);
	});

	it('says how many circuits are new, with those that placement skipped', () => {
		const run = { circuit: 40, startCircuit: 40, activeCup: { elapsedTicks: 1e6 } };
		const { state, events } = play(
			withPermanent(withRun(samples.lateGame, run), { bestCircuit: 28 }),
			1,
		);
		expect(events.at(-1)).toMatchObject({ circuit: 40, isNewBest: true, newCircuits: 12 });
		expect(state.permanent.bestCircuit).toBe(40);
	});

	it('never lowers the best circuit', () => {
		const { state, events } = play(withPermanent(final, { bestCircuit: 18 }), 1);
		expect(events.at(-1)).toEqual({
			type: 'circuitWon',
			circuit: 1,
			isNewBest: false,
			newCircuits: 0,
		});
		expect(state.permanent.bestCircuit).toBe(18);
	});
});

it('multiplies team income by what the won cups give', () => {
	const custom = buildContent({
		...contentFiles,
		'cups/duo-cup.json': { ...(contentFiles['cups/duo-cup.json'] as object), incomeMultiplier: 3 },
	});
	expect(cupMultiplier(samples.start, custom).toNumber()).toBe(1);
	expect(cupMultiplier(samples.twoRecruits, custom).toNumber()).toBe(3);
	expect(cupMultiplier(samples.fullTeam, custom).toNumber()).toBeCloseTo(3 * 1.5 ** 3);
	const placed = withRun(samples.newTeam, { startCircuit: 26, circuit: 26 });
	expect(cupMultiplier(placed, custom).toNumber()).toBeCloseTo(3 * 1.5 ** 5);
});
