import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { createEngine } from '../engine.ts';
import { samples } from '../samples.fixture.ts';
import {
	createGameState,
	createRunState,
	type GameState,
	type PermanentState,
	type RunState,
} from '../state.ts';
import { canAscend, renownOnAscend } from './index.ts';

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
	starredAliases: 'kept',
	lastRunAliases: 'kept',
	latestDay: 'kept',
} satisfies Record<keyof PermanentState, 'kept' | 'raised'>;

function fieldsThatAre<K extends string>(fields: Record<K, string>, what: string): K[] {
	return (Object.keys(fields) as K[]).filter((field) => fields[field] === what);
}

/** Late in a run, with something in every field that ascending could lose or forget to clear. */
const before: GameState = {
	...samples.lateGame,
	run: {
		...samples.lateGame.run,
		upgradeLevels: samples.aiming.run.upgradeLevels,
		offers: samples.newTeam.run.offers,
	},
	permanent: { ...samples.lateGame.permanent, rng: [1, 2, 3, 4] },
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
