import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from './commands.ts';
import { content } from './content.fixture.ts';
import { num } from './num.ts';
import { aimUpgradePrice } from './range/index.ts';
import { samples } from './samples.fixture.ts';
import { createGameState, type GameState } from './state.ts';

const BUY_HIT_PAY: Command = { type: 'buyAimUpgrade', aimUpgradeId: 'hit-pay' };
const BUY_CASE: Command = { type: 'buyCases', caseId: 'box', count: 1 };
const OPEN_CASE: Command = { type: 'openCases', caseId: 'box', count: 1 };

/** After the Duo Cup, so cases are on sale. */
function withMoney(money: number | string, seed = 'seed'): GameState {
	const state = createGameState(seed);
	return { ...state, run: { ...state.run, cupsWon: 1, money: num(money) } };
}

function mustApply(state: GameState, command: Command): GameState {
	const result = applyCommand(state, content, command);
	if (!result.ok) throw new Error(result.reason);
	return result.state;
}

describe('applyCommand', () => {
	it('never changes the state it was given', () => {
		const state = mustApply(withMoney(1e6), BUY_CASE);
		const before = structuredClone(state);
		mustApply(state, OPEN_CASE);
		mustApply(state, BUY_HIT_PAY);
		expect(structuredClone(state)).toEqual(before);
	});

	it('gives the same drops for the same seed', () => {
		const openMany = (seed: string) => {
			const { run, permanent, session } = withMoney(0, seed);
			let state: GameState = {
				run,
				permanent: { ...permanent, unopenedCases: { box: 50 } },
				session,
			};
			for (let count = 0; count < 50; count++) state = mustApply(state, OPEN_CASE);
			return state.permanent.inventory.map(({ itemId, wear }) => ({ itemId, wear }));
		};
		expect(openMany('one')).toEqual(openMany('one'));
		expect(openMany('one')).not.toEqual(openMany('two'));
	});

	it('charges correctly beyond the range of a JavaScript number', () => {
		const state = mustApply(withMoney('1e400'), BUY_HIT_PAY);
		expect(state.run.money.eq('1e400')).toBe(true);
		const manyLevels = { ...state, run: { ...state.run, upgradeLevels: { 'hit-pay': 10_000 } } };
		const price = aimUpgradePrice(manyLevels, content.aimUpgrades.get('hit-pay')!);
		expect(price.exponent).toBe(1644);
	});

	it('clears the run and keeps what the player owns when they ascend', () => {
		const ready = samples.readyToAscend;
		const owned = { ...ready, permanent: { ...ready.permanent, unopenedCases: { box: 1 } } };
		const state = mustApply(owned, OPEN_CASE);
		const next = mustApply(state, { type: 'ascend' });
		expect(next.run.money.toNumber()).toBe(0);
		expect(next.run.upgradeLevels).toEqual({});
		expect(next.permanent.inventory).toEqual(state.permanent.inventory);
	});
});
