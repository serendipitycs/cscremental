import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { modifiedAmount } from '../modifiers.ts';
import { num } from '../num.ts';
import { samples } from '../samples.fixture.ts';
import type { GameState } from '../state.ts';
import { hasTreeUnlock, maxNodeLevel, nodeLevel, nodePrice, nodeRefusal } from './index.ts';

const node = (id: string) => content.tree.get(id)!;

function withTree(renown: number | string, treeLevels: Record<string, number> = {}): GameState {
	const { newTeam } = samples;
	return { ...newTeam, permanent: { ...newTeam.permanent, renown: num(renown), treeLevels } };
}

const buy = (state: GameState, nodeId: string) =>
	applyCommand(state, content, { type: 'buyNode', nodeId });

function mustBuy(state: GameState, nodeId: string): GameState {
	const result = buy(state, nodeId);
	if (!result.ok) throw new Error(result.reason);
	return result.state;
}

describe('buyNode', () => {
	it('pays with Renown and leaves the run alone', () => {
		const before = withTree(25);
		const after = mustBuy(before, 'auto-ascend');
		expect(after.permanent.renown.toNumber()).toBe(15);
		expect(hasTreeUnlock(after, content, 'automaticAscending')).toBe(true);
		expect(after.run).toEqual(before.run);
	});

	it('raises the price and the effect of a repeatable node with each level', () => {
		let state = withTree(25, { 'auto-ascend': 1 });
		state = mustBuy(state, 'income');
		expect(nodePrice(state, node('income')).toNumber()).toBe(15);
		state = mustBuy(state, 'income');
		expect(nodeLevel(state, node('income'))).toBe(2);
		expect(state.permanent.renown.toNumber()).toBe(0);
		// The new team has nobody signed, so nothing else changes income.
		expect(modifiedAmount(state, content, 'income', 1).toNumber()).toBe(4);
	});

	it('charges correctly beyond the range of a JavaScript number', () => {
		const state = withTree('1e400', { 'auto-ascend': 1, income: 2000 });
		expect(nodeRefusal(state, node('income'))).toBeNull();
		expect(nodeLevel(mustBuy(state, 'income'), node('income'))).toBe(2001);
	});

	it('refuses a node until every node before it is owned', () => {
		expect(buy(withTree(1000), 'pairs')).toEqual({ ok: false, reason: 'locked' });
		expect(buy(withTree(1000, { plates: 1 }), 'pairs').ok).toBe(true);
	});

	it('refuses levels above the maximum, which is 1 for a node that does not repeat', () => {
		expect(maxNodeLevel(node('plates'))).toBe(1);
		expect(maxNodeLevel(node('range-cases'))).toBe(5);
		expect(maxNodeLevel(node('income'))).toBe(Infinity);
		const state = withTree(1000, { plates: 1, 'range-cases': 5 });
		expect(buy(state, 'plates')).toEqual({ ok: false, reason: 'max-level' });
		expect(buy(state, 'range-cases')).toEqual({ ok: false, reason: 'max-level' });
	});

	it('refuses what the player cannot afford and ids that do not exist', () => {
		expect(buy(withTree(9.9), 'plates')).toEqual({ ok: false, reason: 'too-expensive' });
		expect(buy(withTree(1000), 'ghost')).toEqual({ ok: false, reason: 'unknown-id' });
		expect(buy(withTree(1000), 'constructor')).toEqual({ ok: false, reason: 'unknown-id' });
	});
});
