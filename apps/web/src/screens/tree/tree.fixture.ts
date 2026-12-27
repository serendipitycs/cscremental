import type { Content, TreeNode } from '@cscremental/content';
import { nextUint32, seedRng } from '@cscremental/sim';
import { BRANCHES } from './layout.ts';

export function treeOf(nodes: readonly (Partial<TreeNode> & { id: string })[]): Content['tree'] {
	return new Map(
		nodes.map((node) => [
			node.id,
			{
				name: node.id,
				description: node.id,
				branch: 'range',
				cost: '1',
				requires: [],
				modifiers: [],
				unlocks: [],
				...node,
			},
		]),
	);
}

/** Up to 40 nodes with random branches, prices and requirements. */
export function randomTree(seed: number): Content['tree'] {
	let rng = seedRng(String(seed));
	const below = (limit: number) => {
		const roll = nextUint32(rng);
		rng = roll.rng;
		return roll.value % limit;
	};
	const nodes: (Partial<TreeNode> & { id: string })[] = [];
	const count = 1 + below(40);
	for (let index = 0; index < count; index += 1) {
		const requires = nodes.filter(() => below(8) === 0).map(({ id }) => id);
		const branch = BRANCHES[below(BRANCHES.length)]!.id;
		nodes.push({ id: `node-${index}`, branch, cost: String(below(5)), requires });
	}
	return treeOf(nodes);
}
