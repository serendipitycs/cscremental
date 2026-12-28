import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { createEngine } from '../engine.ts';
import { num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import { SEATS, type GameState, type RunState } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { coachRules } from './coach.ts';

const { lateGame } = samples;
const levelsOf = ({ run }: GameState) => SEATS.map((seat) => run.recruits[seat]!.trainingLevel);

function late(run: Partial<RunState>): GameState {
	return { ...lateGame, run: { ...lateGame.run, ...run } };
}

/** What the Coach did in one second, in order, and the cash before and after each command. */
function playOnce(state: GameState) {
	const { rules } = createEngine(content);
	const done: { command: Command; before: GameState; after: GameState }[] = [];
	coachRules.onTick!(state, {
		...rules,
		apply: (before, command) => {
			const after = rules.apply(before, command);
			if (typeof after !== 'string') done.push({ command, before, after });
			return after;
		},
	});
	return done;
}

const isTraining = ({ command }: { command: Command }) => command.type === 'train';

/** Undoes all training, as when the Coach only bought what raises income. */
function untrained(state: GameState): GameState {
	const recruits = Object.fromEntries(
		SEATS.map((seat) => [seat, { ...state.run.recruits[seat]!, trainingLevel: 1 }]),
	) as unknown as RunState['recruits'];
	return { ...state, run: { ...state.run, recruits } };
}

describe('almost free training late in the game', () => {
	it('gives every recruit a level per second', () => {
		const { state } = advance(lateGame, content, 60 * TICKS_PER_SECOND);
		expect(levelsOf(state)).toEqual([61, 61, 61, 61, 61]);
	});

	it('comes after everything that raises income, and takes nothing from the cash', () => {
		const done = playOnce(late({ money: lateGame.run.money.mul(1000) }));
		const first = done.findIndex(isTraining);
		expect(first).toBeGreaterThan(0);
		expect(done.slice(first).map(({ command }) => command)).toEqual(
			SEATS.map((seat) => ({ type: 'train', seat, levels: 1 })),
		);
		for (const { before, after } of done.slice(first)) {
			expect(after.run.money.eq(before.run.money)).toBe(true);
		}
	});

	it('never delays a cup or another purchase', () => {
		let trained = lateGame;
		let without = lateGame;
		for (let second = 0; second < 600; second++) {
			trained = advance(trained, content, TICKS_PER_SECOND).state;
			without = untrained(advance(without, content, TICKS_PER_SECOND).state);
			expect(untrained(trained).run).toEqual(without.run);
		}
		expect(without.run.cupsWon).toBeGreaterThan(lateGame.run.cupsWon);
		expect(without.run.casesBought).toBeGreaterThan(lateGame.run.casesBought);
		expect(Math.min(...levelsOf(trained))).toBeGreaterThan(300);
	});

	it('waits until the price disappears from the cash', () => {
		// The second level of the cheapest recruit costs 13,800, and nothing else is affordable.
		const trainedWith = (money: string) =>
			playOnce(late({ money: num(money) })).map(({ command }) => command);
		expect(trainedWith('1.3e20')).toEqual([]);
		expect(trainedWith('1.5e20')).toEqual([{ type: 'train', seat: 'entry', levels: 1 }]);
	});

	it('stays at one level per second, however rich the team is', () => {
		const done = playOnce(late({ money: num('1e5000') })).filter(isTraining);
		expect(done).toHaveLength(SEATS.length);
	});
});

describe('almost free training for time away', () => {
	const comeBack = (state: GameState, seconds: number) => {
		const result = applyCommand(state, content, {
			type: 'returnFromAway',
			seconds,
			today: '2026-12-28',
		});
		if (!result.ok) throw new Error(result.reason);
		const paid = result.events.find((event) => event.type === 'awayIncomePaid')!;
		return { state: result.state, paid };
	};

	it('gives a level for each paid second, and leaves the whole pay', () => {
		const { state, paid } = comeBack(lateGame, 90);
		expect(levelsOf(state)).toEqual([91, 91, 91, 91, 91]);
		expect(state.run.money.eq(lateGame.run.money.add(paid.money))).toBe(true);
	});

	it('stops when training starts to cost something, and goes on as the team earns more', () => {
		const { state } = comeBack(lateGame, 9 * 60 * 60);
		const levels = levelsOf(state);
		expect(Math.min(...levels)).toBeGreaterThan(1000);
		expect(Math.max(...levels)).toBeLessThan(2000);
		expect(comeBack(late({ money: num('1e5000') }), 9 * 60 * 60).state.run.recruits.entry).toEqual(
			expect.objectContaining({ trainingLevel: 1 + 2 * 60 * 60 }),
		);
	});

	it('needs the Coach, and leaves an early team alone', () => {
		const { permanent } = lateGame;
		const alone = { ...lateGame, permanent: { ...permanent, coachUnlocked: false } };
		expect(levelsOf(comeBack(alone, 3600).state)).toEqual(levelsOf(lateGame));
		const { fullTeam, readyToAscend } = samples;
		for (const early of [fullTeam, readyToAscend]) {
			expect(levelsOf(comeBack(early, 2 * 60 * 60).state)).toEqual(levelsOf(early));
		}
	});
});
