import { describe, expect, it } from 'vitest';
import { renownOnAscend } from '../ascend/index.ts';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { cupMultiplier, nextCup } from '../cups/index.ts';
import { teamIncome } from '../income.ts';
import { num, type Num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import { SEATS, type GameState, type PermanentState, type RunState } from '../state.ts';
import { advance } from '../tick.ts';
import {
	affordableSourceLevels,
	circuitMultiplier,
	completedCircuit,
	openSources,
	sourceIncome,
	sourcePrice,
} from './index.ts';

const CHAMPIONSHIP_FEE = 2.1e9;

const change = (
	state: GameState,
	run: Partial<RunState>,
	permanent: Partial<PermanentState> = {},
): GameState => ({
	...state,
	run: { ...state.run, ...run },
	permanent: { ...state.permanent, ...permanent },
});

/** Amounts may differ in the last digits between machines. */
function expectAmount(amount: Num | null, expected: Num | number | string) {
	expect(amount).not.toBeNull();
	expect(amount!.div(expected).toNumber()).toBeCloseTo(1, 9);
}

/** Traits can shorten cups. */
function withoutTraits(state: GameState): GameState {
	const recruits = Object.fromEntries(
		SEATS.map((seat) => [seat, { ...state.run.recruits[seat], traitId: 'none' }]),
	) as RunState['recruits'];
	return change(state, { recruits });
}

describe('the cup of an endless circuit', () => {
	it('costs 16 times as much as the one before and needs the whole team, but not the player', () => {
		const cup = nextCup(withoutTraits(samples.readyToAscend), content)!;
		expectAmount(cup.fee, CHAMPIONSHIP_FEE * 16);
		expect(cup).toMatchObject({
			cupId: null,
			circuit: 2,
			ticks: 600,
			recruitsNeeded: 5,
			needsPlayer: false,
		});
		// Beyond the range of a JavaScript number.
		const far = change(samples.readyToAscend, { circuit: 301 });
		expect(nextCup(far, content)!.fee.exponent).toBe(370);
	});

	it('gets the discounts on fees', () => {
		const state = change(samples.readyToAscend, {}, { treeLevels: { 'cheap-cups': 1 } });
		expectAmount(nextCup(state, content)!.fee, CHAMPIONSHIP_FEE * 16 * 0.9);
	});

	it('leads to the next circuit, and the time in it starts over', () => {
		const start = change(withoutTraits(samples.readyToAscend), { money: num('1e11') });
		const entered = applyCommand(start, content, { type: 'enterCup' });
		if (!entered.ok) throw new Error(entered.reason);
		const { state, events } = advance(entered.state, content, 600);
		expect(events).toContainEqual({
			type: 'circuitWon',
			circuit: 2,
			isNewBest: true,
			newCircuits: 1,
		});
		expect(state.run).toMatchObject({
			circuit: 3,
			startCircuit: 1,
			circuitStartTick: start.run.tick + 599,
			cupsWon: 7,
			activeCup: null,
		});
		expect(completedCircuit(state, content)).toBe(2);
		expect(renownOnAscend(state, content).toNumber()).toBe(20);
	});
});

describe('income sources', () => {
	const rich = change(samples.lateGame, { money: num('1e200') });

	it('open with each circuit won, and only the newest six are for sale', () => {
		expect(openSources(samples.fullTeam, content)).toEqual([]);
		expect(openSources(samples.readyToAscend, content)).toEqual([1]);
		expect(openSources(samples.lateGame, content)).toEqual([68, 69, 70, 71, 72, 73]);
		expect(sourcePrice(samples.lateGame, content, 67)).toBeNull();
		expect(sourcePrice(samples.lateGame, content, 74)).toBeNull();
	});

	it('cost 2% of the fee of their circuit, and 15% more with each level', () => {
		const state = samples.readyToAscend;
		expectAmount(sourcePrice(state, content, 1), CHAMPIONSHIP_FEE * 0.02);
		const later = change(state, { circuit: 3, sourceLevels: { '2': 3 } });
		const first = CHAMPIONSHIP_FEE * 16 * 0.02 * 1.15 ** 3;
		expectAmount(sourcePrice(later, content, 2), first);
		expectAmount(sourcePrice(later, content, 2, 2), first * 2.15);
	});

	it('earn their price back in 100 seconds at first, and 8 times more with each circuit', () => {
		const income = (sourceLevels: Record<string, number>) =>
			sourceIncome(change(samples.readyToAscend, { sourceLevels }), content);
		const first = (CHAMPIONSHIP_FEE * 0.02) / 100;
		const cups = cupMultiplier(samples.readyToAscend, content);
		expectAmount(income({ '1': 1 }).mul(cups), first);
		expectAmount(income({ '2': 1 }).mul(cups), first * 8);
		// Level 25 has passed the milestones at 10 and 25.
		expectAmount(income({ '1': 25 }).mul(cups), first * 25 * 4);
		expectAmount(income({ '1': 25, '2': 1 }).mul(cups), first * (25 * 4 + 8));
		expect(income({}).toNumber()).toBe(0);
	});

	it('are bought with money, one or more levels at a time', () => {
		const buy = (levels: number | 'max', circuit = 73, state = rich) =>
			applyCommand(state, content, { type: 'buySource', circuit, levels });
		const result = buy(3);
		if (!result.ok) throw new Error(result.reason);
		expect(result.state.run.sourceLevels).toEqual({ ...rich.run.sourceLevels, '73': 15 });

		const poor = change(rich, { money: sourcePrice(rich, content, 73, 4)! });
		expect(affordableSourceLevels(poor, content, 73)).toBe(4);
		const all = buy('max', 73, poor);
		if (!all.ok) throw new Error(all.reason);
		expect(all.state.run.sourceLevels['73']).toBe(16);
		expect(all.state.run.money.toNumber()).toBe(0);
	});

	it('refuse what is not open or too expensive, and counts that make no sense', () => {
		const buy = (circuit: number, levels: number | 'max', state = rich) => {
			const result = applyCommand(state, content, { type: 'buySource', circuit, levels });
			return result.ok ? null : result.reason;
		};
		for (const circuit of [74, 67, 0, -1, 1.5, NaN]) expect(buy(circuit, 1)).toBe('locked');
		const broke = change(rich, { money: num(0) });
		expect(buy(73, 1, broke)).toBe('too-expensive');
		expect(buy(73, 'max', broke)).toBe('too-expensive');
		for (const levels of [0, -1, 1.5, NaN, Infinity]) {
			expect(() => buy(73, levels)).toThrow(RangeError);
		}
	});
});

describe('the bonus for circuits', () => {
	it('is 1.5 times for each endless circuit behind the team, skipped or won', () => {
		expect(circuitMultiplier(samples.fullTeam, content).toNumber()).toBe(1);
		expect(circuitMultiplier(samples.readyToAscend, content).toNumber()).toBe(1);
		const placed = change(samples.newTeam, { circuit: 26, startCircuit: 26 });
		expectAmount(circuitMultiplier(placed, content), 1.5 ** 24);
	});

	it('raises what sources earn for the team', () => {
		const state = change(samples.readyToAscend, { sourceLevels: { '1': 50 } });
		const next = change(state, { circuit: 3 });
		expectAmount(teamIncome(next, content), teamIncome(state, content).mul(1.5));
	});
});
