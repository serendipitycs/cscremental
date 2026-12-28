import { createGameState, type GameState, type RunState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { nextGoal } from './goal.ts';

const { twoRecruits, fullTeam, readyToAscend } = samples;
const withRun = (state: GameState, run: Partial<RunState>): GameState => ({
	...state,
	run: { ...state.run, ...run },
});
const lastShot = (state: GameState, ticksSinceShot: number): GameState => {
	const range = { ...state.session.range, ticksSinceShot };
	return { ...state, session: { ...state.session, range } };
};

describe('nextGoal', () => {
	it('starts with the upgrade that opens the first seat', () => {
		expect(nextGoal(createGameState('seed'), content)).toMatchObject({
			kind: 'openSeat',
			seat: 'entry',
			upgrade: { id: 'hold-to-fire' },
		});
	});

	it('is a recruit while a seat is open', () => {
		const goal = nextGoal(samples.aiming, content);
		expect(goal).toMatchObject({ kind: 'signRecruit', seats: ['entry'] });
		expect(goal.kind === 'signRecruit' && goal.price.toNumber()).toBe(12_000);
	});

	it('is the whole new team, for free, in a later run', () => {
		const goal = nextGoal(samples.newTeam, content);
		expect(goal.kind === 'signRecruit' && goal.seats).toHaveLength(5);
		expect(goal.kind === 'signRecruit' && goal.price.toNumber()).toBe(0);
	});

	it('is the next cup once enough recruits are signed, even without the fee', () => {
		const cup = { cupId: 'trio-cup' };
		const between = withRun(twoRecruits, { activeCup: null });
		expect(nextGoal(between, content)).toMatchObject({ kind: 'enterCup', cup });
	});

	it('is the running cup, which waits for the player when it needs them', () => {
		const goalAfter = (state: GameState, ticks: number) =>
			nextGoal(lastShot(state, ticks), content);
		expect(goalAfter(twoRecruits, 1000)).toMatchObject({ kind: 'winCup', waiting: true });
		expect(goalAfter(twoRecruits, 0)).toMatchObject({ kind: 'winCup', waiting: false });

		const regional = withRun(fullTeam, { activeCup: { elapsedTicks: 5 } });
		expect(goalAfter(regional, 1000)).toMatchObject({
			kind: 'winCup',
			cup: { cupId: 'regional' },
			waiting: false,
		});
	});

	it('is ascending once the last cup of the first run is won, although circuits go on', () => {
		expect(nextGoal(readyToAscend, content).kind).toBe('ascend');
		const oneLeft = withRun(readyToAscend, { circuit: 1, cupsWon: 5 });
		expect(nextGoal(oneLeft, content).kind).toBe('enterCup');
		const later = withRun(samples.lateGame, { activeCup: null });
		expect(nextGoal(later, content)).toMatchObject({ kind: 'enterCup', cup: { circuit: 74 } });
	});
});
