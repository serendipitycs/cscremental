import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import { createGameState, type GameState } from '../state.ts';
import { advance } from '../tick.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { RESTOCK_SECONDS } from './numbers.ts';
import { caseStock, ticksUntilRestock } from './stock.ts';

const RESTOCK = RESTOCK_SECONDS * TICKS_PER_SECOND;

/** A later run with a full team, because cases aren't on sale before that. */
function shop(tick: number, casesBought = 0, ascensions = 5): GameState {
	const { run, permanent, session } = createGameState('stock');
	return {
		run: {
			...run,
			recruits: samples.lateGame.run.recruits,
			tick,
			casesBought,
			cupsWon: 1,
			money: num('1e60'),
		},
		permanent: { ...permanent, ascensions },
		session,
	};
}

const buy = (count: number): Command => ({ type: 'buyCases', caseId: 'box', count });
const reasonOf = (state: GameState, command: Command) => {
	const result = applyCommand(state, content, command);
	return result.ok ? null : result.reason;
};
function mustApply(state: GameState, command: Command): GameState {
	const result = applyCommand(state, content, command);
	if (!result.ok) throw new Error(result.reason);
	return result.state;
}

describe('the case shop in later runs', () => {
	it('is empty at first and gets one case every 70 seconds', () => {
		expect(RESTOCK).toBe(700);
		expect(caseStock(shop(0))).toBe(0);
		expect(caseStock(shop(RESTOCK - 1))).toBe(0);
		expect(caseStock(shop(RESTOCK))).toBe(1);
		expect(caseStock(shop(2 * RESTOCK - 1))).toBe(1);
		expect(caseStock(shop(2 * RESTOCK))).toBe(2);
	});

	it('knows the time to the next case, also while some are left', () => {
		expect(ticksUntilRestock(shop(0))).toBe(RESTOCK);
		expect(ticksUntilRestock(shop(RESTOCK - 1))).toBe(1);
		expect(ticksUntilRestock(shop(RESTOCK))).toBe(RESTOCK);
		expect(ticksUntilRestock(shop(3 * RESTOCK + 100, 1))).toBe(RESTOCK - 100);
	});

	it('sells exactly what is left, one at a time or several at once', () => {
		const three = shop(3 * RESTOCK);
		expect(reasonOf(shop(RESTOCK - 1), buy(1))).toBe('unavailable');
		expect(reasonOf(three, buy(4))).toBe('unavailable');
		const soldOut = mustApply(three, buy(3));
		expect(caseStock(soldOut)).toBe(0);
		expect(reasonOf(soldOut, buy(1))).toBe('unavailable');

		const oneSold = mustApply(three, buy(1));
		expect(caseStock(oneSold)).toBe(2);
		expect(reasonOf(oneSold, buy(3))).toBe('unavailable');
		expect(reasonOf(oneSold, buy(2))).toBeNull();
	});

	it('has one more to sell once that much time was played', () => {
		const almost = shop(RESTOCK - 1);
		expect(reasonOf(advance(almost, content, 1).state, buy(1))).toBeNull();
	});

	it('gets nothing while the game is closed', () => {
		const { run, permanent, session } = samples.lateGame;
		const state = { run: { ...run, casesBought: 22, money: num(0) }, permanent, session };
		const back = mustApply(state, {
			type: 'returnFromAway',
			seconds: 8 * 60 * 60,
			today: '2026-12-27',
		});
		expect(back.run.money.gt(0)).toBe(true);
		expect(caseStock(back)).toBe(0);
		expect(ticksUntilRestock(back)).toBe(ticksUntilRestock(state));
	});

	it('owes nothing for a save that bought more before the limit existed', () => {
		const state = shop(2 * RESTOCK, 18);
		expect(caseStock(state)).toBe(0);
		expect(ticksUntilRestock(state)).toBe(17 * RESTOCK);
		expect(caseStock(shop(19 * RESTOCK, 18))).toBe(1);
	});
});

it('has no limit in the first run', () => {
	const state = shop(0, 0, 0);
	expect(caseStock(state)).toBeNull();
	expect(ticksUntilRestock(state)).toBeNull();
	expect(reasonOf(state, buy(10))).toBeNull();
});
