import { buildContent } from '@cscremental/content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fullRenownOnAscend, renownOnAscend } from '../ascend/index.ts';
import { applyCommand } from '../commands.ts';
import { content, contentFiles } from '../content.fixture.ts';
import { createEngine } from '../engine.ts';
import type { GameEvent } from '../events.ts';
import { teamIncome } from '../income.ts';
import * as items from '../items/index.ts';
import { num } from '../num.ts';
import { RANKS, rankOf } from '../recruits/index.ts';
import { samples } from '../samples.fixture.ts';
import { createRunState, openGame, SEATS, type GameState, type RunState } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { circuitRules, circuitsGained, placementCircuit, sourceIncome } from './index.ts';

afterEach(() => {
	vi.restoreAllMocks();
});

/** Items that carry a team this many circuits further, for each rank from the lowest. */
function giveItems(circuitsByRank: readonly number[]) {
	vi.spyOn(items, 'itemPower').mockImplementation(({ run }) => {
		const ranks = SEATS.map((seat) => rankOf(run.recruits[seat]?.caliber ?? 0));
		const lowest = Math.min(...ranks.map((rank) => RANKS.indexOf(rank)));
		return num(4 / 3).pow(circuitsByRank[lowest] ?? circuitsByRank.at(-1)!);
	});
}

/** A run that just started, with a team of this Caliber, no traits and no tree. */
function team(caliber: number, run: Partial<RunState> = {}): GameState {
	const { lateGame } = samples;
	const recruits = Object.fromEntries(
		SEATS.map((seat) => [seat, { ...lateGame.run.recruits[seat], traitId: 'none', caliber }]),
	) as RunState['recruits'];
	return openGame(
		{ ...createRunState(), recruits, ...run },
		{ ...lateGame.permanent, treeLevels: {}, unopenedCases: {} },
	);
}

function react(state: GameState, event: GameEvent) {
	const { rules, events, deliver } = createEngine(content, [circuitRules]);
	rules.emit(event);
	return { state: deliver(state), events: events.slice(1) };
}

const signed: GameEvent = { type: 'recruitSigned', seat: 'leader' };
const ranked: GameEvent = { type: 'rankReached', seat: 'leader', rank: 'legend' };

describe('where a team belongs', () => {
	it('counts circuits by the extra power that each one needs', () => {
		expect(circuitsGained(num(1))).toBe(0);
		expect(circuitsGained(num(1000))).toBeCloseTo(24.01);
		expect(circuitsGained(num('1e400'))).toBeCloseTo(3201.6, 0);
	});

	it('is 16 circuits below its power while it climbs, and 6 once all are Legends', () => {
		giveItems([60]);
		expect(placementCircuit(team(1000), content)).toBe(46);
		expect(placementCircuit(team(1499), content)).toBe(46);
		expect(placementCircuit(team(1500), content)).toBe(56);
	});

	it('is never below Circuit 2, except for a team that has to win the first cups again', () => {
		giveItems([12]);
		expect(placementCircuit(team(1000), content)).toBe(2);
		giveItems([11]);
		expect(placementCircuit(team(1000), content)).toBe(1);
	});

	it('is Circuit 1 until the team is complete', () => {
		giveItems([60]);
		const { recruits } = team(1000).run;
		const state = team(1000, { recruits: { ...recruits, sniper: null } });
		expect(placementCircuit(state, content)).toBe(1);
	});
});

describe('placing a new team', () => {
	it('sets the circuit and the case prices, and gives the starting sources', () => {
		giveItems([60]);
		const { state, events } = react(team(1000, { tick: 70 }), signed);
		expect(state.run).toMatchObject({
			circuit: 46,
			startCircuit: 46,
			circuitStartTick: 70,
			sourceLevels: { '42': 25, '43': 25, '44': 25, '45': 1 },
		});
		expect(events).toEqual([{ type: 'teamPlaced', from: 1, circuit: 46 }]);
	});

	it('gives only sources of circuits that exist', () => {
		giveItems([18]);
		expect(react(team(1000), signed).state.run.sourceLevels).toEqual({
			'1': 25,
			'2': 25,
			'3': 1,
		});
	});

	it('happens with the last signature, whether the player or the Coach signs', () => {
		giveItems([60]);
		const { newTeam } = samples;
		let state: GameState = { ...newTeam, permanent: { ...newTeam.permanent, treeLevels: {} } };
		for (const seat of SEATS) {
			expect(state.run.circuit).toBe(1);
			const result = applyCommand(state, content, { type: 'signRecruit', seat, offer: 0 });
			if (!result.ok) throw new Error(result.reason);
			state = result.state;
		}
		expect(state.run.circuit).toBeGreaterThanOrEqual(46);

		const byCoach = applyCommand(newTeam, content, { type: 'signCoachPicks' });
		if (!byCoach.ok) throw new Error(byCoach.reason);
		expect(byCoach.state.run.circuit).toBeGreaterThanOrEqual(46);
	});

	it('ends a cup entered before the team was complete', () => {
		giveItems([60]);
		const early = team(1000, { cupsWon: 1, activeCup: { elapsedTicks: 50 } });
		expect(react(early, signed).state.run).toMatchObject({ circuit: 46, activeCup: null });
	});

	it('never happens in the first run', () => {
		giveItems([60]);
		const start = team(1000);
		const first = { ...start, permanent: { ...start.permanent, ascensions: 0 } };
		expect(react(first, signed)).toEqual({ state: first, events: [] });
	});

	it('pays no Renown before a cup is won, and then for every circuit behind the team', () => {
		giveItems([60]);
		const { state } = react(team(1000), signed);
		expect(renownOnAscend(state, content).toNumber()).toBe(0);
		const next = react(
			{ ...state, run: { ...state.run, cupsWon: 1 } },
			{ type: 'circuitWon', circuit: 46, isNewBest: false, newCircuits: 0 },
		).state;
		expect(fullRenownOnAscend(next, content).toNumber()).toBe(460);
		const later = { ...next, run: { ...next.run, tick: 20 * 60 * TICKS_PER_SECOND } };
		expect(renownOnAscend(later, content).toNumber()).toBe(230);
	});
});

describe('a new rank', () => {
	it('moves the team up and keeps what it has', () => {
		giveItems([60, 60, 60, 60, 70]);
		const start = team(1500, {
			tick: 900,
			money: num(500),
			circuit: 48,
			startCircuit: 46,
			sourceLevels: { '47': 60 },
			cupsWon: 8,
		});
		const { state, events } = react(start, ranked);
		expect(events).toEqual([{ type: 'teamPlaced', from: 48, circuit: 66 }]);
		expect(state.run).toMatchObject({
			circuit: 66,
			startCircuit: 66,
			circuitStartTick: 900,
			cupsWon: 8,
			sourceLevels: { '47': 60, '62': 25, '63': 25, '64': 25, '65': 1 },
		});
		expect(state.run.money.toNumber()).toBe(500);
	});

	it('never lowers a source or the income, however short the way up is', () => {
		giveItems([60]);
		const sourceLevels = { '51': 60, '52': 60, '53': 40, '54': 9 };
		const start = team(1500, { circuit: 55, startCircuit: 46, sourceLevels });
		const { run } = react(start, ranked).state;
		expect(run).toMatchObject({
			circuit: 56,
			sourceLevels: { ...sourceLevels, '54': 25, '55': 1 },
		});
		expect(teamIncome({ ...start, run }, content).gt(teamIncome(start, content))).toBe(true);
	});

	it('changes nothing for a team that is already further', () => {
		giveItems([60]);
		const start = team(1500, { circuit: 56, startCircuit: 46 });
		expect(react(start, ranked)).toEqual({ state: start, events: [] });
	});

	it('waits for the end of Circuit 1 in a run that started there', () => {
		giveItems([10, 10, 30]);
		const start = team(1200, { cupsWon: 4 });
		expect(react(start, ranked).state).toBe(start);
		const { state, events } = react(
			{ ...start, run: { ...start.run, cupsWon: 6 } },
			{ type: 'circuitWon', circuit: 1, isNewBest: false, newCircuits: 0 },
		);
		expect(events).toEqual([{ type: 'teamPlaced', from: 2, circuit: 16 }]);
		expect(state.run.startCircuit).toBe(16);
	});
});

it('raises only what the free levels of sources earn with a stronger start', () => {
	const files = {
		...contentFiles,
		'tree/head-start.json': {
			id: 'head-start',
			name: 'Head start',
			description: 'Test content',
			branch: 'team',
			cost: '1',
			requires: [],
			modifiers: [{ stat: 'startingIncome', op: 'multiply', value: '1.5' }],
		},
	};
	const withNode = buildContent(files);
	giveItems([60]);
	const placed = react(team(1000), signed).state;
	const owner = {
		...placed,
		permanent: { ...placed.permanent, treeLevels: { 'head-start': 1 } },
	};
	const gainWith = (level: number) => {
		const sourceLevels = { ...owner.run.sourceLevels, '45': level };
		const state = { ...owner, run: { ...owner.run, sourceLevels } };
		return sourceIncome(state, withNode).sub(sourceIncome(state, content));
	};
	const free = sourceIncome(placed, content);
	expect(gainWith(1).div(free).toNumber()).toBeCloseTo(0.5);
	// Levels bought later earn as usual, so the gain stays the same.
	expect(gainWith(70).div(free).toNumber()).toBeCloseTo(0.5);
});

/** A whole run without input, with item power like that of a player around ascension 100. */
it(
	'climbs in about ten minutes, and buys about 19 cases in the whole run',
	{ timeout: 60_000 },
	() => {
		giveItems([41, 55, 75, 88, 98]);
		let state = openGame(createRunState(), {
			...team(1000).permanent,
			treeLevels: { 'auto-ascend': 1 },
			ascensions: 100,
			coachUnlocked: true,
			coachEnabled: true,
			subOutUnlocked: true,
		});
		const placed: { readonly circuit: number; readonly minute: number }[] = [];
		let ended: RunState | null = null;
		let casesAtFirstCup: number | null = null;
		for (let second = 1; !ended && second <= 90 * 60; second++) {
			const minute = Math.ceil(second / 60);
			const result = advance(state, content, TICKS_PER_SECOND);
			state = result.state;
			for (const event of result.events) {
				if (event.type === 'teamPlaced' && !ended) placed.push({ circuit: event.circuit, minute });
				if (event.type === 'cupWon') casesAtFirstCup ??= state.run.casesBought;
				if (event.type === 'ascended') ended ??= event.previousRun;
			}
		}
		expect(placed.map(({ circuit }) => circuit)).toEqual([27, 41, 61, 74, 94]);
		expect(placed.at(-1)!.minute).toBeGreaterThanOrEqual(7);
		expect(placed.at(-1)!.minute).toBeLessThanOrEqual(14);

		// Without the limited stock, the first cup came with 18 to 20 cases already bought, so ending
		// each run there was by far the fastest way to collect them.
		expect(casesAtFirstCup).toBeLessThanOrEqual(2);

		// The model buys 19. With case prices that stay at the first placement, it buys 361.
		expect(ended?.startCircuit).toBe(94);
		expect(ended?.casesBought).toBeGreaterThanOrEqual(16);
		expect(ended?.casesBought).toBeLessThanOrEqual(24);
	},
);
