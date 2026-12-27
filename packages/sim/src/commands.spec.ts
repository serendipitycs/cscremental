import { describe, expect, it } from 'vitest';
import { applyCommand, type Command } from './commands.ts';
import { content } from './content.fixture.ts';
import { num } from './num.ts';
import { upgradeCost } from './placeholder/index.ts';
import { createGameState, type GameState } from './state.ts';

function withMoney(state: GameState, money: number | string): GameState {
	return { ...state, run: { ...state.run, money: num(money) } };
}

function mustApply(state: GameState, command: Command): GameState {
	const result = applyCommand(state, content, command);
	if (!result.ok) throw new Error(result.reason);
	return result.state;
}

describe('applyCommand', () => {
	it('never changes the state it was given', () => {
		const state = withMoney(createGameState('seed'), 1e6);
		const before = structuredClone(state);
		mustApply(state, { type: 'openCase', caseId: 'box' });
		mustApply(state, { type: 'buyUpgrade', upgradeId: 'manual' });
		expect(structuredClone(state)).toEqual(before);
	});

	it('charges a growing price for upgrades and stops at the maximum level', () => {
		const buy: Command = { type: 'buyUpgrade', upgradeId: 'manual' };
		let state = withMoney(createGameState('seed'), 35);
		state = mustApply(state, buy);
		state = mustApply(state, buy);
		expect(state.run.money.toNumber()).toBe(5);
		expect(applyCommand(state, content, buy)).toEqual({ ok: false, reason: 'max-level' });
	});

	it('refuses purchases the player cannot afford and ids that do not exist', () => {
		const state = createGameState('seed');
		expect(applyCommand(state, content, { type: 'openCase', caseId: 'box' })).toEqual({
			ok: false,
			reason: 'too-expensive',
		});
		expect(applyCommand(state, content, { type: 'buyUpgrade', upgradeId: 'ghost' })).toEqual({
			ok: false,
			reason: 'unknown-id',
		});
	});

	it('gives the same drops for the same seed', () => {
		const openMany = (seed: string) => {
			let state = withMoney(createGameState(seed), 1e7);
			const drops: (string | undefined)[] = [];
			for (let count = 0; count < 50; count++) {
				const result = applyCommand(state, content, { type: 'openCase', caseId: 'box' });
				if (!result.ok) throw new Error(result.reason);
				state = result.state;
				for (const event of result.events) {
					if (event.type === 'casesOpened') drops.push(event.copies[0]?.itemId);
				}
			}
			return drops;
		};
		expect(openMany('one')).toEqual(openMany('one'));
		expect(openMany('one')).not.toEqual(openMany('two'));
	});

	it('adds each drop as a separate 1-star copy with its own id, wear and origin', () => {
		const itemId = expect.any(String) as string;
		let state = withMoney(createGameState('seed'), 1e6);
		for (let count = 0; count < 3; count++) {
			state = mustApply(state, { type: 'openCase', caseId: 'box' });
		}
		const added = {
			itemId,
			stars: 1,
			wear: expect.any(Number) as number,
			origin: { kind: 'case', caseId: 'box' },
			locked: false,
		};
		expect(state.permanent.inventory).toEqual([
			{ id: 1, ...added },
			{ id: 2, ...added },
			{ id: 3, ...added },
		]);
		expect(new Set(state.permanent.inventory.map(({ wear }) => wear)).size).toBe(3);
		expect(state.permanent.nextCopyId).toBe(4);
	});

	it('charges and pays correctly beyond the range of a JavaScript number', () => {
		const state = mustApply(withMoney(createGameState('seed'), '1e400'), {
			type: 'buyUpgrade',
			upgradeId: 'manual',
		});
		expect(state.run.money.eq('1e400')).toBe(true);
		expect(upgradeCost(content.upgrades.get('passive')!, 10_000).exponent).toBe(413);
	});

	it('clears the run and keeps permanent state when a new run starts', () => {
		const state = mustApply(withMoney(createGameState('seed'), 1e6), {
			type: 'openCase',
			caseId: 'box',
		});
		const next = mustApply(state, { type: 'startNewRun' });
		expect(next.run.money.toNumber()).toBe(0);
		expect(next.permanent).toEqual(state.permanent);
	});
});
