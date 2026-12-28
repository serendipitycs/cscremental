import type { Modifier, TreeNode } from '@cscremental/content';
import { loadContent } from '@cscremental/content/node';
import { formatMultiplier, formatWhole } from '@cscremental/format';
import { applyCommand, num, type GameState } from '@cscremental/sim';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { describeEffects, describeNode, levelText, suggestNode } from './node-info.ts';
import { treeOf } from './tree.fixture.ts';

const withTree = (renown: string, treeLevels: Record<string, number>): GameState => ({
	...samples.lateGame,
	permanent: { ...samples.lateGame.permanent, renown: num(renown), treeLevels },
});
const describeSample = (state: GameState, id: string) =>
	describeNode(state, sampleContent, sampleContent.tree.get(id)!);

describe('describeNode', () => {
	it('tells whether a node can be bought, and names what is missing', () => {
		const state = withTree('10', { plates: 1 });
		expect(describeSample(state, 'plates').status).toBe('max-level');
		expect(describeSample(state, 'pairs').status).toBe('affordable');
		expect(describeSample(withTree('9', { plates: 1 }), 'pairs').status).toBe('too-expensive');

		const runners = describeSample(state, 'runners');
		expect(runners.status).toBe('locked');
		expect(runners.missing.map(({ id }) => id)).toEqual(['pairs']);
	});

	it('writes levels only for nodes that have several', () => {
		const state = withTree('0', { income: 6, 'range-cases': 3 });
		expect(levelText(describeSample(state, 'plates'))).toBeNull();
		expect(levelText(describeSample(state, 'income'))).toBe('Level 6');
		expect(levelText(describeSample(state, 'range-cases'))).toBe('Level 3 of 5');
	});
});

describe('prices of the real tree', () => {
	const content = loadContent();
	/** Prices from here on are shortened, such as to 1.03K. */
	const SHORTENED = 1000;

	it.each([...content.tree.values()])('sells $id for exactly the price shown', (node) => {
		const required = Object.fromEntries([...content.tree.keys()].map((id) => [id, 1]));
		let levels = 0;
		for (;;) {
			const state = withTree('0', { ...required, [node.id]: levels });
			const { price, status } = describeNode(state, content, node);
			if (status === 'max-level' || price.gte(SHORTENED)) break;

			const buyWith = (renown: number) =>
				applyCommand(
					{ ...state, permanent: { ...state.permanent, renown: num(renown) } },
					content,
					{ type: 'buyNode', nodeId: node.id },
				);
			const shown = Number(formatWhole(price));
			expect(buyWith(shown - 1)).toEqual({ ok: false, reason: 'too-expensive' });
			for (const left of [0, 7]) {
				const result = buyWith(shown + left);
				expect(result.ok && result.state.permanent.renown.toNumber()).toBe(left);
			}
			levels++;
		}
		expect(levels).toBeGreaterThan(0);
	});
});

describe('suggestNode', () => {
	const suggest = (state: GameState) =>
		suggestNode(['plates', 'runners', 'pairs'].map((id) => describeSample(state, id)))?.node.id;

	it('prefers a node the player can buy, then one to save for', () => {
		expect(suggest(withTree('10', { plates: 1 }))).toBe('pairs');
		expect(suggest(withTree('0', { plates: 1 }))).toBe('pairs');
		expect(suggest(withTree('0', { plates: 1, pairs: 1, runners: 1 }))).toBe('plates');
		expect(suggestNode([])).toBeUndefined();
	});
});

describe('describeEffects', () => {
	function effect(modifier: Modifier, level: number, repeat?: TreeNode['repeat']) {
		const tree = treeOf([{ id: 'node', modifiers: [modifier], repeat }]);
		const content = { ...sampleContent, tree };
		const state = withTree('0', { node: level, plates: 1 });
		const info = describeNode(state, content, tree.get('node')!);
		const [first] = describeEffects(info, state, content, formatMultiplier);
		return [first?.now, first?.next];
	}
	const forever = { costGrowth: 2 };

	it('compares this level with the next', () => {
		const double: Modifier = { stat: 'income', op: 'multiply', value: '2' };
		expect(effect(double, 0, forever)).toEqual([null, '×2']);
		expect(effect(double, 6, forever)).toEqual(['×64', '×128']);
		expect(effect(double, 1)).toEqual(['×2', null]);
	});

	it('writes shares as percentages and hours with their unit', () => {
		const cases: Modifier = { stat: 'rangeCases', op: 'add', value: '0.02' };
		expect(effect(cases, 3, forever)).toEqual(['+6%', '+8%']);
		expect(effect({ stat: 'awayHours', op: 'add', value: '1.5' }, 1, forever)).toEqual([
			'+1.5 h',
			'+3 h',
		]);
	});

	it('writes reductions as a percentage, and never as free', () => {
		const cheaper: Modifier = { stat: 'cupFee', op: 'multiply', value: '0.9' };
		expect(effect(cheaper, 1, forever)).toEqual(['−10%', '−19%']);
		expect(effect(cheaper, 100, forever)[0]).toBe('÷37.6K');
	});
});
