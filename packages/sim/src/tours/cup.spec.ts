import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content as plainContent } from '../content.fixture.ts';
import { cupTicks, nextCup } from '../cups/index.ts';
import { createEngine } from '../engine.ts';
import type { GameEvent } from '../events.ts';
import { num, type Num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import { SEATS, type GameState, type PermanentState, type RunState } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { AUTO_ASCEND_AFTER_SECONDS } from '../tree/index.ts';
import { nextTourCup, runningTourCup, tourCupBlocker } from './index.ts';
import { tourSamples } from './samples.fixture.ts';
import { tourContent } from './tours.fixture.ts';

const ENTER: Command = { type: 'enterTourCup' };
const LAST_DAY = '2027-02-21';

interface Changes {
	readonly run?: Partial<RunState>;
	readonly permanent?: Partial<PermanentState>;
}
const change = (state: GameState, { run, permanent }: Changes): GameState => ({
	...state,
	run: { ...state.run, ...run },
	permanent: { ...state.permanent, ...permanent },
});

/** Without the Coach, so that only these rules spend money. */
const start = change(tourSamples.tourStart, { permanent: { coachUnlocked: false } });

function apply(state: GameState, command: Command) {
	const result = applyCommand(state, tourContent, command);
	if (!result.ok) throw new Error(result.reason);
	return result;
}
const ticksOf = (state: GameState) => nextTourCup(state, tourContent)!.ticks;
const typesOf = (events: readonly GameEvent[]) => events.map(({ type }) => type);

/** One tick before the running Tour cup finishes. */
function almostWon(state: GameState, seasonId = 'harbor'): GameState {
	const elapsedTicks = cupTicks(state, tourContent, 180) - 1;
	return change(state, { run: { tourCup: { seasonId, elapsedTicks } } });
}

it('has a sample that shows the last ten seconds, with the time that its bonuses take off', () => {
	const { elapsedTicks, ticks } = runningTourCup(tourSamples.tourCupAfterSeason, tourContent)!;
	expect(ticks - elapsedTicks).toBe(10 * TICKS_PER_SECOND);
});

describe('entering the Tour cup', () => {
	it('costs a quarter of the next normal cup, which it runs beside', () => {
		const { fee } = nextCup(start, tourContent)!;
		const { state } = apply(start, ENTER);
		expect(start.run.money.sub(state.run.money).div(fee).toNumber()).toBeCloseTo(0.25);
		expect(state.run.tourCup).toEqual({ seasonId: 'harbor', elapsedTicks: 0 });
		expect(state.run.activeCup).toEqual(start.run.activeCup);
	});

	it('only needs its own fee, not that of the normal cup', () => {
		const { fee } = nextTourCup(start, tourContent)!;
		const withMoney = (money: Num) => change(start, { run: { money } });
		expect(fee.lt(nextCup(start, tourContent)!.fee)).toBe(true);
		expect(apply(withMoney(fee), ENTER).state.run.money.toNumber()).toBe(0);
		expect(tourCupBlocker(withMoney(fee.mul(0.99)), tourContent)).toBe('too-expensive');
	});

	it('takes three minutes, or less with what shortens cups', () => {
		const noTraits = Object.fromEntries(
			SEATS.map((seat) => [seat, { ...start.run.recruits[seat]!, traitId: 'none' }]),
		) as RunState['recruits'];
		const plain = change(start, {
			run: { recruits: noTraits },
			permanent: { treeLevels: {}, loadouts: samples.start.permanent.loadouts },
		});
		expect(ticksOf(plain)).toBe(180 * TICKS_PER_SECOND);
		const recruits = { ...noTraits, entry: { ...noTraits.entry!, traitId: 'closer' } };
		expect(ticksOf(change(plain, { run: { recruits } }))).toBeLessThan(ticksOf(plain));
	});

	it('says why it is not possible', () => {
		const blocker = (changes: Changes) => tourCupBlocker(change(start, changes), tourContent);
		expect(blocker({})).toBeNull();
		expect(blocker({ run: { money: num(0) } })).toBe('too-expensive');
		expect(blocker({ run: { tourCup: { seasonId: 'harbor', elapsedTicks: 3 } } })).toBe(
			'unavailable',
		);
		expect(blocker({ permanent: { latestDay: '2027-02-24' } })).toBe('locked');
		expect(blocker({ permanent: { tours: null } })).toBe('locked');
		// Not placed yet, so the fee would be next to nothing.
		expect(blocker({ run: { recruits: { ...start.run.recruits, leader: null } } })).toBe('locked');
		expect(applyCommand(samples.lateGame, plainContent, ENTER)).toEqual({
			ok: false,
			reason: 'locked',
		});
	});
});

describe('playing it', () => {
	it('is won when its time is over, and can be entered again', () => {
		const entered = apply(start, ENTER).state;
		const ticks = ticksOf(start);
		const before = advance(entered, tourContent, ticks - 1).state;
		expect(runningTourCup(before, tourContent)).toEqual({
			seasonId: 'harbor',
			elapsedTicks: ticks - 1,
			ticks,
		});
		const { state, events } = advance(before, tourContent, 1);
		expect(events).toContainEqual({ type: 'tourCupWon', seasonId: 'harbor' });
		expect(state.run).toMatchObject({ tourCup: null, tourCupsWon: 1 });
		expect(runningTourCup(state, tourContent)).toBeNull();
		expect(tourCupBlocker(state, tourContent)).toBeNull();
	});

	it('changes nothing else about the run', () => {
		const without = advance(start, tourContent, 1).state;
		const { state, events } = advance(almostWon(start), tourContent, 1);
		expect(typesOf(events)).not.toContain('cupWon');
		expect(state.run).toEqual({ ...without.run, tourCupsWon: 1 });
	});

	it('counts for contracts, as a cup and as a Tour cup', () => {
		const { state } = advance(almostWon(start), tourContent, 1);
		const tours = state.permanent.tours!;
		expect(tours.contracts).toContainEqual({ contractId: 'two-cups', progress: 1 });
		expect(tours.seasons.harbor!.finishedWeeklies).toEqual(['harbor-week-1']);
	});
});

describe('when its season ends', () => {
	const contract = (contractId: string, progress: number) => ({ contractId, progress });
	const ids = ({ permanent }: GameState) =>
		permanent.tours!.contracts.map(({ contractId }) => contractId);
	const lastDay = almostWon(
		change(start, {
			permanent: {
				latestDay: LAST_DAY,
				tours: { ...start.permanent.tours!, contracts: [contract('harbor-cups', 2)] },
			},
		}),
	);
	const nextDay = apply(lastDay, {
		type: 'returnFromAway',
		seconds: 0,
		today: '2027-02-22',
	}).state;

	it('finishes, and gives its Marks to that season', () => {
		expect(ids(nextDay)[0]).toBe('harbor-cups');
		const { state, events } = advance(nextDay, tourContent, 1);
		expect(events).toContainEqual({ type: 'contractFinished', contractId: 'harbor-cups' });
		expect(state.permanent.tours!.seasons.harbor!.marks).toBe(6);
		expect(state.permanent.tours!.offSeason.marks).toBe(0);
	});

	it.each([
		['is won', (state: GameState) => advance(state, tourContent, 1).state],
		['is given up by ascending', (state: GameState) => apply(state, { type: 'ascend' }).state],
	])('makes room for contracts that are still possible once it %s', (_, end) => {
		const contracts = [contract('harbor-cups', 0), contract('level-30', 5)];
		const tours = { ...nextDay.permanent.tours!, contracts };
		const after = end(change(nextDay, { permanent: { tours } }));
		expect(after.run.tourCup).toBeNull();
		expect(ids(after)).toHaveLength(2);
		expect(ids(after)).not.toContain('harbor-cups');
		expect(after.permanent.tours!.contracts).toContainEqual(contract('level-30', 5));
	});
});

describe('the end of a run', () => {
	const slow = AUTO_ASCEND_AFTER_SECONDS * TICKS_PER_SECOND;
	const recruits = Object.fromEntries(
		SEATS.map((seat) => [seat, { ...start.run.recruits[seat]!, caliber: 1500 }]),
	) as RunState['recruits'];
	const tick = slow * 3;
	/** One tick before a slow cup is won, which ends the run by itself. */
	const ending = change(start, {
		run: {
			recruits,
			tick,
			circuitStartTick: tick - slow - 1,
			activeCup: { elapsedTicks: nextCup(start, tourContent)!.ticks - 1 },
		},
	});
	const withTourCup = (ticksLeft: number) =>
		change(ending, {
			run: { tourCup: { seasonId: 'harbor', elapsedTicks: ticksOf(ending) - ticksLeft } },
		});
	const ascensions = (state: GameState) => state.permanent.ascensions - start.permanent.ascensions;

	it('comes at once without a Tour cup', () => {
		expect(ascensions(advance(ending, tourContent, 1).state)).toBe(1);
	});

	it('waits until a running Tour cup is won and counted', () => {
		const waiting = advance(withTourCup(100), tourContent, 99).state;
		expect(ascensions(waiting)).toBe(0);
		expect(waiting.run.tourCup).not.toBeNull();
		const { state, events } = advance(waiting, tourContent, 1);
		expect(ascensions(state)).toBe(1);
		expect(state.session.ascendsAfterTourCup).toBe(false);
		const order = typesOf(events);
		expect(order.indexOf('tourCupWon')).toBeLessThan(order.indexOf('tourReward'));
		expect(order.indexOf('tourReward')).toBeLessThan(order.indexOf('ascended'));
		expect(order).toContain('autoAscended');
	});

	it('still comes when both finish in the same tick', () => {
		expect(ascensions(advance(withTourCup(1), tourContent, 1).state)).toBe(1);
	});

	it('still comes when another cup is won in the meantime', () => {
		const waiting = advance(withTourCup(100), tourContent, 1).state;
		const { rules, deliver } = createEngine(tourContent);
		const { circuit } = waiting.run;
		rules.emit({ type: 'cupWon', cupId: null, circuit });
		rules.emit({ type: 'circuitWon', circuit, isNewBest: false, newCircuits: 0 });
		const further = deliver(waiting);
		expect(further.run.circuit).toBe(circuit + 1);
		expect(ascensions(advance(further, tourContent, 99).state)).toBe(1);
	});

	it('does not carry over to the next run when the player ascends first', () => {
		const waiting = advance(withTourCup(100), tourContent, 1).state;
		expect(waiting.session.ascendsAfterTourCup).toBe(true);
		const { state } = apply(waiting, { type: 'ascend' });
		expect(state.session.ascendsAfterTourCup).toBe(false);
		expect(state.run.tourCup).toBeNull();
	});

	it('never comes from a Tour cup alone', () => {
		expect(ascensions(advance(almostWon(start), tourContent, 1).state)).toBe(0);
	});
});
