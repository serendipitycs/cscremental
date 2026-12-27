import type { Content, TreeNode, TreeUnlock } from '@cscremental/content';
import { atLevel, type ActiveModifier } from '../modifiers.ts';
import type { Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import { countOf, type GameState } from '../state.ts';

export type TreeCommand = { readonly type: 'buyNode'; readonly nodeId: string };

/** Missing: buying nodes and ascending automatically. That is `t1`. Bulk opening is in `cases/`. */
export const treeRules: FeatureRules<TreeCommand> = {
	commands: { buyNode: notBuilt },
};

export interface OwnedNode {
	readonly node: TreeNode;
	readonly level: number;
}

/** Ignores nodes that content no longer has. */
export function ownedNodes(state: GameState, content: Content): OwnedNode[] {
	return Object.entries(state.permanent.treeLevels).flatMap(([id, level]) => {
		const node = content.tree.get(id);
		return node && level > 0 ? [{ node, level }] : [];
	});
}

export function hasTreeUnlock(state: GameState, content: Content, unlock: TreeUnlock): boolean {
	return ownedNodes(state, content).some(({ node }) => node.unlocks.includes(unlock));
}

/** The Renown for the next level. */
export function nodePrice(state: GameState, node: TreeNode): Num {
	const level = countOf(state.permanent.treeLevels, node.id);
	return levelPrice(node.cost, node.repeat?.costGrowth ?? 1, level);
}

export function treeModifiers(state: GameState, content: Content): ActiveModifier[] {
	return ownedNodes(state, content).flatMap(({ node, level }) =>
		node.modifiers.map((modifier) => atLevel(modifier, level)),
	);
}
