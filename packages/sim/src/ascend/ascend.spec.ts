import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { createEngine } from '../engine.ts';
import { num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import {
	createGameState,
	createRunState,
	type GameState,
	type PermanentState,
	type RunState,
} from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { openTours } from '../tours/days.ts';
import { tourContent } from '../tours/tours.fixture.ts';
import { canAscend, fullRenownOnAscend, renownBuildUp, renownOnAscend } from './index.ts';

const MINUTE = 60 * TICKS_PER_SECOND;

// Both lists name every field, so a new one doesn't compile until someone decides what happens to it.
const RUN = {
	tick: 'reset',
	money: 'reset',
	upgradeLevels: 'reset',
	sourceLevels: 'reset',
	startCircuit: 'reset',
	circuit: 'reset',
	circuitStartTick: 'reset',
	cupsWon: 'reset',
	activeCup: 'reset',
	casesBought: 'reset',
	recruits: 'left to recruits/',
	offers: 'reset',
	player: 'reset',
	tourCup: 'reset',
	tourCupsWon: 'reset',
	squad: 'reset',
	maps: 'reset',
	rival: 'reset',
	graduateSeat: 'reset',
} satisfies Record<keyof RunState, 'reset' | 'left to recruits/'>;

const PERMANENT = {
	rng: 'kept',
	inventory: 'kept',
	nextCopyId: 'kept',
	unopenedCases: 'kept',
	rangeCaseProgress: 'kept',
	spares: 'kept',
	loadouts: 'kept',
	renown: 'raised',
	treeLevels: 'kept',
	ascensions: 'raised',
	bestCircuit: 'kept',
	subOutUnlocked: 'kept',
	coachUnlocked: 'kept',
	coachEnabled: 'kept',
	starredAliases: 'kept',
	lastRunAliases: 'kept',
	latestDay: 'kept',
	tours: 'kept',
	squadJob: 'kept',
	mapPoints: 'kept',
	mapChoice: 'kept',
	rivalWins: 'kept',
	rivalSlot: 'kept',
	academy: 'kept',
	invitationals: 'kept',
} satisfies Record<keyof PermanentState, 'kept' | 'raised'>;

function fieldsThatAre<K extends string>(fields: Record<K, string>, what: string): K[] {
	return (Object.keys(fields) as K[]).filter((field) => fields[field] === what);
}

/** Late in a run, with something in every field that ascending could lose or forget to clear. */
const before: GameState = {
	...samples.lateGame,
	run: {
		...samples.lateGame.run,
		tick: 30 * MINUTE,
		upgradeLevels: samples.aiming.run.upgradeLevels,
		offers: samples.newTeam.run.offers,
		tourCup: { seasonId: 'harbor', elapsedTicks: 40 },
		tourCupsWon: 2,
		squad: { recruits: samples.newTeam.run.offers.entry, job: 'scouting' },
		maps: { pairs: [['depot', 'quarry']], chosen: 'depot' },
		rival: { rivalId: 'foxes', faced: true },
		graduateSeat: 'support',
	},
	permanent: {
		...samples.lateGame.permanent,
		rng: [1, 2, 3, 4],
		tours: openTours(tourContent, {
			rng: [1, 2, 3, 4],
			day: '2027-01-20',
			inventory: [],
			openSlots: [],
		}),
		squadJob: 'prizeMoney',
		mapPoints: { depot: 12 },
		mapChoice: 'player',
		rivalWins: { foxes: 3 },
		rivalSlot: 'blade',
		academy: { prospect: null, offers: ['alias-001'], graduates: 4, lastGraduates: ['alias-002'] },
		invitationals: { medals: { 'odd-cup': 'silver' }, attempts: 2, loadouts: {} },
	},
};

/** Without the other features reacting, so their rules can't hide a mistake in this one. */
function ascendAlone(state: GameState) {
	const { rules, events } = createEngine(content);
	const next = rules.apply(state, { type: 'ascend' });
	if (typeof next === 'string') throw new Error(next);
	return { next, events };
}

describe('ascend', () => {
	const { next, events } = ascendAlone(before);

	it('is tested with a state that has no field at its starting value', () => {
		const fresh = createGameState('fresh');
		for (const field of Object.keys(RUN) as (keyof RunState)[]) {
			expect(before.run[field], field).not.toEqual(fresh.run[field]);
		}
		for (const field of Object.keys(PERMANENT) as (keyof PermanentState)[]) {
			expect(before.permanent[field], field).not.toEqual(fresh.permanent[field]);
		}
	});

	it.each(fieldsThatAre(RUN, 'reset'))('resets %s', (field) => {
		expect(next.run[field]).toEqual(createRunState()[field]);
	});

	it.each(fieldsThatAre(PERMANENT, 'kept'))('keeps %s', (field) => {
		expect(next.permanent[field]).toEqual(before.permanent[field]);
	});

	it('pays 10 Renown per circuit on top of what the player has, and counts the run', () => {
		// Circuit 74 is being played, so 73 is the last one finished.
		expect(next.permanent.renown.toNumber()).toBe(42_000 + 730);
		expect(next.permanent.ascensions).toBe(101);
	});

	it('leaves the recruits for recruits/ to clear, and tells it who they were', () => {
		expect(next.run.recruits).toBe(before.run.recruits);
		expect(events).toHaveLength(1);
		expect(events[0]).toMatchObject({ type: 'ascended', previousRun: before.run });
		expect(events[0]?.type === 'ascended' && events[0].renown.toNumber()).toBe(730);
	});

	it('leaves the aim range alone', () => {
		expect(next.session).toBe(before.session);
	});

	it('never changes the state it was given', () => {
		const copy = structuredClone(before);
		ascendAlone(before);
		expect(structuredClone(before)).toEqual(copy);
	});

	it('loses nothing the player owns once every feature has reacted', () => {
		const result = applyCommand(before, content, { type: 'ascend' });
		if (!result.ok) throw new Error(result.reason);
		// Recruiting may roll new offers and remember the old team.
		const changedByRecruits: string[] = ['rng', 'lastRunAliases'];
		for (const field of fieldsThatAre(PERMANENT, 'kept')) {
			if (changedByRecruits.includes(field)) continue;
			expect(result.state.permanent[field], field).toEqual(before.permanent[field]);
		}
	});
});

describe('when ascending is possible', () => {
	it.each(['start', 'aiming', 'twoRecruits', 'fullTeam', 'newTeam'] as const)(
		'refuses and pays nothing in the sample %s',
		(name) => {
			const state = samples[name];
			expect(canAscend(state, content)).toBe(false);
			expect(renownOnAscend(state, content).toNumber()).toBe(0);
			expect(applyCommand(state, content, { type: 'ascend' })).toEqual({
				ok: false,
				reason: 'locked',
			});
		},
	);

	it('opens with the Championship, which pays the first 10 Renown', () => {
		const state = samples.readyToAscend;
		const cupsWon = content.cups.size - 1;
		const oneCupLeft = { ...state, run: { ...state.run, circuit: 1, cupsWon } };
		expect(canAscend(oneCupLeft, content)).toBe(false);
		expect(canAscend(state, content)).toBe(true);
		expect(renownOnAscend(state, content).toNumber()).toBe(10);
		expect(ascendAlone(state).next.permanent.renown.toNumber()).toBe(10);
	});

	it('is possible while a cup is running, as in the late game', () => {
		expect(samples.lateGame.run.activeCup).not.toBeNull();
		expect(canAscend(samples.lateGame, content)).toBe(true);
	});

	it('refuses a second time in a row, so one run never pays twice', () => {
		const first = applyCommand(samples.readyToAscend, content, { type: 'ascend' });
		if (!first.ok) throw new Error(first.reason);
		expect(applyCommand(first.state, content, { type: 'ascend' })).toEqual({
			ok: false,
			reason: 'locked',
		});
	});
});

describe('the Renown build-up', () => {
	/** The late game with Circuit 73 finished, which pays 730 in full. */
	const playedFor = (tick: number, ascensions = 100): GameState => ({
		...samples.lateGame,
		run: { ...samples.lateGame.run, tick },
		permanent: { ...samples.lateGame.permanent, ascensions },
	});
	const paysAfter = (tick: number, ascensions?: number) =>
		renownOnAscend(playedFor(tick, ascensions), content).toNumber();

	it('pays nothing for 10 minutes, then grows evenly to the full amount at 30', () => {
		expect(paysAfter(0)).toBe(0);
		expect(paysAfter(10 * MINUTE)).toBe(0);
		expect(paysAfter(20 * MINUTE)).toBe(365);
		expect(paysAfter(30 * MINUTE - 1)).toBe(729);
		expect(paysAfter(30 * MINUTE)).toBe(730);
		expect(paysAfter(300 * MINUTE)).toBe(730);
	});

	it.each([
		[93, 6000, 0],
		[93, 6012, 0],
		[93, 6013, 1],
		[26, 9000, 65],
		[93, 12_000, 465],
		[93, 17_999, 929],
		[93, 18_000, 930],
		[93, 90_000, 930],
	])('pays as designed for Circuit %s at tick %s: %s', (completed, tick, renown) => {
		const state = playedFor(tick);
		const run = { ...state.run, circuit: completed + 1 };
		expect(renownOnAscend({ ...state, run }, content).toNumber()).toBe(renown);
	});

	it('pays whole Renown, rounded down', () => {
		// Exactly 70% of 730, which is not a whole number of points in floating point.
		expect(paysAfter(24 * MINUTE)).toBe(511);
	});

	it('leaves the first run alone', () => {
		expect(paysAfter(1, 0)).toBe(730);
		expect(renownBuildUp(playedFor(1, 0))).toEqual({
			share: 1,
			ticksUntilStart: 0,
			ticksUntilFull: 0,
		});
	});

	it('never locks ascending, and pays what it shows', () => {
		for (const [tick, renown] of [
			[1 * MINUTE, 0],
			[26 * MINUTE, 584],
		] as const) {
			const state = playedFor(tick);
			expect(canAscend(state, content)).toBe(true);
			expect(renownOnAscend(state, content).toNumber()).toBe(renown);
			const { next, events } = ascendAlone(state);
			expect(next.permanent.renown.toNumber()).toBe(42_000 + renown);
			expect(events[0]?.type === 'ascended' && events[0].renown.toNumber()).toBe(renown);
		}
	});

	it('knows the full amount and the time to its start and end', () => {
		expect(fullRenownOnAscend(playedFor(0), content).toNumber()).toBe(730);
		expect(fullRenownOnAscend(samples.newTeam, content).toNumber()).toBe(0);
		expect(renownBuildUp(playedFor(4 * MINUTE))).toEqual({
			share: 0,
			ticksUntilStart: 6 * MINUTE,
			ticksUntilFull: 26 * MINUTE,
		});
		expect(renownBuildUp(playedFor(25 * MINUTE))).toEqual({
			share: 0.75,
			ticksUntilStart: 0,
			ticksUntilFull: 5 * MINUTE,
		});
	});

	it('starts again with each run', () => {
		const result = applyCommand(playedFor(40 * MINUTE), content, { type: 'ascend' });
		if (!result.ok) throw new Error(result.reason);
		expect(renownBuildUp(result.state).ticksUntilFull).toBe(30 * MINUTE);
	});

	it('does not grow while the game is closed', () => {
		const played = playedFor(20 * MINUTE);
		const state = { ...played, run: { ...played.run, money: num(0) } };
		const result = applyCommand(state, content, {
			type: 'returnFromAway',
			seconds: 8 * 60 * 60,
			today: '2026-12-27',
		});
		if (!result.ok) throw new Error(result.reason);
		expect(result.state.run.money.gt(0)).toBe(true);
		expect(renownBuildUp(result.state)).toEqual(renownBuildUp(state));
	});
});
