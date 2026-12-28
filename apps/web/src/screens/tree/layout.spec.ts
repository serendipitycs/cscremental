import type { TreeNode } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { COLUMNS, findGap, layoutTree, type BranchLayout } from './layout.ts';
import { randomTree, treeOf } from './tree.fixture.ts';

const place = (branch: BranchLayout | undefined, id: string) =>
	branch?.nodes.find(({ node }) => node.id === id);

const layout = (nodes: readonly (Partial<TreeNode> & { id: string })[]) =>
	layoutTree(treeOf(nodes))[0]!;

describe('layoutTree', () => {
	it('puts each node below everything it requires, and one parent straight above', () => {
		const branch = layout([
			{ id: 'root' },
			{ id: 'middle', requires: ['root'] },
			{ id: 'last', requires: ['middle', 'root'] },
		]);
		expect(branch.nodes.map(({ node, row }) => [node.id, row])).toEqual([
			['root', 0],
			['middle', 1],
			['last', 2],
		]);
		expect(place(branch, 'middle')?.x).toBe(place(branch, 'root')?.x);
		expect(branch.links).toHaveLength(3);
	});

	it('spreads siblings evenly under their parent, cheapest first', () => {
		const branch = layout([
			{ id: 'root' },
			{ id: 'a', cost: '1e400', requires: ['root'] },
			{ id: 'b', cost: '2', requires: ['root'] },
		]);
		expect(place(branch, 'root')?.x).toBe(1);
		expect([place(branch, 'b')?.x, place(branch, 'a')?.x]).toEqual([0.5, 1.5]);
	});

	it('leaves out empty branches and ignores requirements from other branches', () => {
		const branches = layoutTree(
			treeOf([
				{ id: 'slot', branch: 'vault' },
				{ id: 'cups', branch: 'business', requires: ['slot'] },
			]),
		);
		expect(branches.map(({ id }) => id)).toEqual(['business', 'vault']);
		expect(place(branches[0], 'cups')?.row).toBe(0);
		expect(branches[0]?.links).toEqual([]);
	});

	it('leads long lines through gaps between cards', () => {
		const { nodes } = layout([
			{ id: 'root' },
			{ id: 'middle', requires: ['root'] },
			{ id: 'last', requires: ['middle', 'root'] },
		]);
		expect(findGap(nodes, 1, 1.5)).toBe(1);
		expect(findGap(nodes, 1, 0.5)).toBe(0.5);
	});

	it('fits any tree into its columns without overlaps', () => {
		for (let seed = 0; seed < 200; seed += 1) {
			for (const { nodes } of layoutTree(randomTree(seed))) {
				for (const { row: current } of nodes) {
					const row = nodes.filter((placed) => placed.row === current);
					row.forEach(({ x }, index) => {
						expect(x).toBeGreaterThanOrEqual(index === 0 ? 0 : row[index - 1]!.x + 1 - 1e-9);
						expect(x).toBeLessThanOrEqual(COLUMNS - 1);
					});
				}
				const rowOf = new Map(nodes.map(({ node, row }) => [node.id, row]));
				for (const { node, row } of nodes) {
					for (const id of node.requires) expect(rowOf.get(id) ?? -1).toBeLessThan(row);
				}
			}
		}
	});
});
