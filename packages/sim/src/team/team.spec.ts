import { buildContent } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content, contentFiles } from '../content.fixture.ts';
import { teamIncome } from '../income.ts';
import { num, type Num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState, SeatId } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import {
	affordableLevels,
	affordableTraining,
	recruitIncome,
	seatIncome,
	trainingPrice,
	type TeamCommand,
} from './index.ts';

const { twoRecruits, fullTeam } = samples;

const withMoney = (state: GameState, money: Num | number | string): GameState => ({
	...state,
	run: { ...state.run, money: num(money) },
});

function withLevel(state: GameState, seat: SeatId, trainingLevel: number): GameState {
	const recruit = { ...state.run.recruits[seat]!, trainingLevel };
	return { ...state, run: { ...state.run, recruits: { ...state.run.recruits, [seat]: recruit } } };
}

const train = (state: GameState, levels: TeamCommand['levels'], seat: SeatId = 'entry') =>
	applyCommand(state, content, { type: 'train', seat, levels });

function mustTrain(state: GameState, levels: TeamCommand['levels']): GameState {
	const result = train(state, levels);
	if (!result.ok) throw new Error(result.reason);
	return result.state;
}

const entryLevel = (state: GameState) => state.run.recruits.entry?.trainingLevel;

describe('train', () => {
	it('charges for the levels and changes only that recruit', () => {
		const price = trainingPrice(twoRecruits, content, 'entry', 3)!;
		const state = withMoney(twoRecruits, price.mul(2));
		const next = mustTrain(state, 3);
		expect(next.run).toEqual({
			...state.run,
			money: next.run.money,
			recruits: {
				...state.run.recruits,
				entry: { ...state.run.recruits.entry, trainingLevel: 28 },
			},
		});
		expect(next.run.money.div(price).toNumber()).toBeCloseTo(1, 10);
	});

	it('costs the same in one step or level by level', () => {
		const start = withMoney(twoRecruits, '1e8');
		let stepped = start;
		for (let level = 0; level < 10; level++) stepped = mustTrain(stepped, 1);
		const together = mustTrain(start, 10);
		expect(entryLevel(stepped)).toBe(entryLevel(together));
		expect(stepped.run.money.div(together.run.money).toNumber()).toBeCloseTo(1, 10);
	});

	it('buys as many levels as the money allows with max', () => {
		const state = withMoney(twoRecruits, '1e8');
		const count = affordableTraining(state, content, 'entry');
		const next = mustTrain(state, 'max');
		expect(count).toBeGreaterThan(1);
		expect(entryLevel(next)).toBe(25 + count);
		expect(train(next, 1)).toEqual({ ok: false, reason: 'too-expensive' });
		expect(train(next, 'max')).toEqual({ ok: false, reason: 'too-expensive' });
	});

	it('works beyond the range of a JavaScript number', () => {
		const next = mustTrain(withMoney(twoRecruits, '1e400'), 'max');
		expect(next.run.money.gte(0)).toBe(true);
		expect(entryLevel(next)).toBeGreaterThan(6000);
		expect(seatIncome(next, content).gt(seatIncome(twoRecruits, content))).toBe(true);
	});

	it('refuses levels that cost too much, and seats without a recruit', () => {
		const state = withMoney(twoRecruits, trainingPrice(twoRecruits, content, 'entry', 2)!);
		expect(train(state, 3)).toEqual({ ok: false, reason: 'too-expensive' });
		expect(train(state, 1, 'leader')).toEqual({ ok: false, reason: 'locked' });
		expect(train(state, 'max', 'leader')).toEqual({ ok: false, reason: 'locked' });
	});

	it.each([0, -1, 1.5, NaN, Infinity])('rejects %d levels', (levels) => {
		expect(() => train(withMoney(twoRecruits, '1e8'), levels)).toThrow(RangeError);
	});
});

describe('affordableLevels', () => {
	it.each([1, 1.0001, 1.15, 2.5])('buys exactly what the money covers at growth %d', (growth) => {
		for (const count of [1, 2, 3, 7, 8, 100]) {
			// Half a level more than needed keeps the check away from rounding.
			const spare = num(10)
				.mul(num(growth).pow(20 + count))
				.div(2);
			let price = spare;
			for (let level = 20; level < 20 + count; level++) {
				price = price.add(num(growth).pow(level).mul(10));
			}
			expect(affordableLevels(price, 10, growth, 20)).toBe(count);
		}
	});

	it('is 0 when one level is too expensive, and stays a safe integer when levels are free', () => {
		expect(affordableLevels(num(9), 10, 1.15, 0)).toBe(0);
		expect(affordableLevels(num(0), 0, 1.15, 5)).toBe(Number.MAX_SAFE_INTEGER - 5);
	});
});

describe('seatIncome', () => {
	it('is 0 without recruits', () => {
		expect(seatIncome(samples.start, content).toNumber()).toBe(0);
		expect(recruitIncome(samples.start, content, 'entry').toNumber()).toBe(0);
	});

	it.each([
		[1, 9.6],
		[9, 9.6 * 9],
		[10, 9.6 * 10 * 2],
		[24, 9.6 * 24 * 2],
		[25, 9.6 * 25 * 4],
		[200, 9.6 * 200 * 2 ** 7],
		[250, 9.6 * 250 * 2 ** 7],
	])('counts levels and the milestones reached at level %d', (level, income) => {
		const state = withLevel(twoRecruits, 'entry', level);
		expect(recruitIncome(state, content, 'entry').toNumber()).toBeCloseTo(income, 6);
	});

	it('adds up all recruits, also the one on the bench', () => {
		const isIn = (value: boolean): GameState => ({
			...fullTeam,
			run: { ...fullTeam.run, player: { seat: 'sniper', isIn: value } },
		});
		// Levels 80, 72, 51, 38 and 1.
		const expected =
			9.6 * 80 * 2 ** 4 + 96 * 72 * 2 ** 3 + 640 * 51 * 2 ** 3 + 2900 * 38 * 2 ** 2 + 20_000;
		expect(seatIncome(isIn(false), content).toNumber()).toBeCloseTo(expected, 4);
		expect(seatIncome(isIn(true), content)).toEqual(seatIncome(isIn(false), content));
	});

	it('is paid over time, with the bonuses for the whole team', () => {
		// The Coach would spend some of it.
		const start = { ...fullTeam, permanent: { ...fullTeam.permanent, coachUnlocked: false } };
		const perSecond = teamIncome(start, content);
		const after = advance(start, content, 10 * TICKS_PER_SECOND).state;
		const earned = after.run.money.sub(start.run.money);
		expect(earned.div(perSecond.mul(10)).toNumber()).toBeCloseTo(1, 6);
	});
});

describe('starting income', () => {
	const boosted = buildContent({
		...contentFiles,
		'tree/head-start.json': {
			id: 'head-start',
			name: 'Head start',
			description: 'Test content',
			branch: 'team',
			cost: '10',
			requires: [],
			modifiers: [{ stat: 'startingIncome', op: 'multiply', value: '3' }],
		},
	});
	const ascended = (state: GameState, ascensions: number): GameState => ({
		...state,
		permanent: { ...state.permanent, ascensions, treeLevels: { 'head-start': 1 } },
	});
	const FIRST_LEVELS = 9.6 + 96;
	const newRecruits = withLevel(withLevel(twoRecruits, 'entry', 1), 'support', 1);

	it('raises what the free first levels earn', () => {
		expect(seatIncome(ascended(newRecruits, 1), boosted).toNumber()).toBeCloseTo(3 * FIRST_LEVELS);
	});

	it('adds the same amount however far the team is trained', () => {
		const trained = seatIncome(twoRecruits, content);
		const gained = seatIncome(ascended(twoRecruits, 1), boosted).sub(trained);
		expect(gained.toNumber()).toBeCloseTo(2 * FIRST_LEVELS);
	});

	it('does nothing in the first run or without recruits', () => {
		expect(seatIncome(ascended(newRecruits, 0), boosted).toNumber()).toBeCloseTo(FIRST_LEVELS);
		expect(seatIncome(ascended(samples.start, 1), boosted).toNumber()).toBe(0);
	});
});
