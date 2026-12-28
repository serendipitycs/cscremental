import { expect, it } from 'vitest';
import { content } from '../content.fixture.ts';
import { createEngine, FEATURES } from '../engine.ts';
import type { GameEvent } from '../events.ts';
import { num } from '../num.ts';
import type { FeatureRules, Refusal, Rules } from '../rules.ts';
import { samples } from '../samples.fixture.ts';
import { createRunState, SEATS, type GameState, type Recruit, type SeatId } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { AUTO_ASCEND_AFTER_SECONDS, treeRules } from './index.ts';

const CIRCUIT = 90;
const SLOW = AUTO_ASCEND_AFTER_SECONDS * TICKS_PER_SECOND;

/** The moment of a cup win, with a team of Legends that owns automatic ascending. */
function winAfter(ticks: number, weakest = 1500): GameState {
	const { run, permanent, session } = samples.lateGame;
	const recruits = Object.fromEntries(
		SEATS.map((seat, index) => [
			seat,
			{ ...run.recruits[seat], caliber: index === 0 ? weakest : 1500 },
		]),
	) as Record<SeatId, Recruit>;
	return {
		run: { ...run, circuit: CIRCUIT, circuitStartTick: 1000, tick: 1000 + ticks, recruits },
		permanent,
		session,
	};
}

type Ascend = (state: GameState, rules: Rules) => GameState | Refusal;

const ascend: Ascend = (state, { emit }) => {
	emit({ type: 'ascended', previousRun: state.run, renown: num(10) });
	return { ...state, run: createRunState() };
};

/** Stands in for the other features, so these tests only depend on the order of events. */
function win(state: GameState, { ascendWith = ascend, nextCircuit = CIRCUIT + 1 } = {}) {
	const circuits: FeatureRules<never> = {
		commands: {},
		onEvent: (current, event) =>
			event.type === 'circuitWon'
				? {
						...current,
						run: { ...current.run, circuit: nextCircuit, circuitStartTick: current.run.tick },
					}
				: current,
	};
	const tree: FeatureRules<never> = {
		commands: {},
		onEvent: (current, event, rules) =>
			treeRules.onEvent!(current, event, {
				...rules,
				apply: (before) => ascendWith(before, rules),
			}),
	};
	const { rules, events, deliver } = createEngine(content, [circuits, tree]);
	rules.emit({ type: 'cupWon', cupId: null, circuit: CIRCUIT });
	if (nextCircuit > CIRCUIT) {
		rules.emit({ type: 'circuitWon', circuit: CIRCUIT, isNewBest: false, newCircuits: 0 });
	}
	return { state: deliver(state), events };
}

const ascended = (events: readonly GameEvent[]) =>
	events.some(({ type }) => type === 'ascended' || type === 'autoAscended');

it('ends the run after a slow circuit, once the win has counted', () => {
	const { state, events } = win(winAfter(SLOW));
	expect(state.run).toEqual(createRunState());
	expect(events.map(({ type }) => type)).toEqual([
		'cupWon',
		'circuitWon',
		'slowCupWon',
		'ascended',
		'autoAscended',
	]);
	expect(events[3]).toMatchObject({ previousRun: { circuit: CIRCUIT + 1 } });
});

it('goes on while circuits are quick', () => {
	expect(ascended(win(winAfter(SLOW - 1)).events)).toBe(false);
});

it('goes on until the whole team is at the top rank', () => {
	expect(ascended(win(winAfter(SLOW, 1499)).events)).toBe(false);
});

it('goes on when the win moved the team up several circuits', () => {
	expect(ascended(win(winAfter(SLOW), { nextCircuit: CIRCUIT + 2 }).events)).toBe(false);
});

it('goes on when the circuit has more cups', () => {
	expect(ascended(win(winAfter(SLOW), { nextCircuit: CIRCUIT }).events)).toBe(false);
});

it('leaves ascending to the player without the unlock', () => {
	const state = winAfter(SLOW);
	const locked = { ...state, permanent: { ...state.permanent, treeLevels: {} } };
	expect(win(locked).events.map(({ type }) => type)).toEqual(['cupWon', 'circuitWon']);
});

it('says nothing when ascending is refused', () => {
	const { state, events } = win(winAfter(SLOW), { ascendWith: () => 'unavailable' });
	expect(state.run.circuit).toBe(CIRCUIT + 1);
	expect(ascended(events)).toBe(false);
});

it('never reports a manual ascension as automatic', () => {
	const { rules, events, deliver } = createEngine(content, [treeRules]);
	rules.emit({ type: 'ascended', previousRun: samples.lateGame.run, renown: num(10) });
	deliver(samples.newTeam);
	expect(events.map(({ type }) => type)).toEqual(['ascended']);
});

it.each([
	[9, 0],
	[20, (CIRCUIT * 10) / 2],
	[45, CIRCUIT * 10],
])(
	'ascends with the real rules after %s minutes, and pays what the run built up',
	(min, renown) => {
		const slow = winAfter(SLOW);
		const tick = min * 60 * TICKS_PER_SECOND;
		const run = { ...slow.run, tick, circuitStartTick: tick - SLOW, cupsWon: 20 };
		const { rules, events, deliver } = createEngine(content, FEATURES);
		rules.emit({ type: 'slowCupWon', circuit: CIRCUIT });
		const next = deliver({ ...slow, run: { ...run, circuit: CIRCUIT + 1 } });
		expect(next.permanent.ascensions).toBe(slow.permanent.ascensions + 1);
		expect(next.permanent.renown.sub(slow.permanent.renown).toNumber()).toBe(renown);
		expect(events.map(({ type }) => type)).toContain('autoAscended');
	},
);
