import type { Content, TreeNode, TreeUnlock } from '@cscremental/content';
import { keepLatest } from '../latest.ts';
import { atLevel, type ActiveModifier } from '../modifiers.ts';
import type { Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import { RANKS, rankOf } from '../recruits/index.ts';
import type { FeatureRules, Refusal } from '../rules.ts';
import { countOf, SEATS, type GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { AUTO_ASCEND_AFTER_SECONDS } from './numbers.ts';

export { AUTO_ASCEND_AFTER_SECONDS } from './numbers.ts';

/** Buys one level. */
export type TreeCommand = { readonly type: 'buyNode'; readonly nodeId: string };

export type TreeEvent =
	/**
	 * A cup won late in its circuit, so the run ends unless the win took the team much further. Comes
	 * again after a Tour cup that the end of the run waited for.
	 */
	| { readonly type: 'slowCupWon'; readonly circuit: number }
	/** Follows `ascended` when the run ended by itself, once every feature has reacted to that. */
	| { readonly type: 'autoAscended' };

/** What the unlocks do is up to other features, except for ascending automatically. */
export const treeRules: FeatureRules<TreeCommand> = {
	commands: {
		buyNode: (state, { nodeId }, { content }) => {
			const node = content.tree.get(nodeId);
			if (!node) return 'unknown-id';
			const refusal = nodeRefusal(state, node);
			if (refusal) return refusal;

			const { permanent } = state;
			return {
				...state,
				permanent: {
					...permanent,
					renown: permanent.renown.sub(nodePrice(state, node)),
					treeLevels: { ...permanent.treeLevels, [node.id]: nodeLevel(state, node) + 1 },
				},
			};
		},
	},

	onEvent: (state, event, { content, emit, apply }) => {
		// Winning the circuit resets its start, so the time it took is only known here. The run can't
		// end yet, because the other features still have to count the win.
		if (event.type === 'cupWon' && hasTreeUnlock(state, content, 'automaticAscending')) {
			const ticks = state.run.tick - state.run.circuitStartTick;
			if (ticks >= AUTO_ASCEND_AFTER_SECONDS * TICKS_PER_SECOND) {
				emit({ type: 'slowCupWon', circuit: event.circuit });
			}
		}

		if (event.type === 'tourCupWon' && state.session.ascendsAfterTourCup) {
			// Every circuit takes longer than the one before, so any won since then doesn't matter.
			emit({ type: 'slowCupWon', circuit: state.run.circuit - 1 });
			return withWaitingAscension(state, false);
		}
		// The player may have ascended by hand while it waited.
		if (event.type === 'ascended') return withWaitingAscension(state, false);

		if (event.type === 'slowCupWon' && isRunOver(state, event.circuit)) {
			if (state.run.tourCup) return withWaitingAscension(state, true);
			const next = apply(state, { type: 'ascend' });
			if (typeof next === 'string') return state;
			emit({ type: 'autoAscended' });
			return next;
		}
		return state;
	},
};

function withWaitingAscension(state: GameState, ascendsAfterTourCup: boolean): GameState {
	if (state.session.ascendsAfterTourCup === ascendsAfterTourCup) return state;
	return { ...state, session: { ...state.session, ascendsAfterTourCup } };
}

/** A new rank can move the team up several circuits, and then the climb goes on. */
function isRunOver({ run }: GameState, wonCircuit: number): boolean {
	const topRank = RANKS.at(-1);
	return (
		run.circuit === wonCircuit + 1 &&
		SEATS.every((seat) => {
			const recruit = run.recruits[seat];
			return recruit !== null && rankOf(recruit.caliber) === topRank;
		})
	);
}

export interface OwnedNode {
	readonly node: TreeNode;
	readonly level: number;
}

const treeParts = ({ permanent }: GameState, content: Content) => [content, permanent.treeLevels];

/** Ignores nodes that content no longer has. */
export const ownedNodes = keepLatest(treeParts, (state, content): readonly OwnedNode[] =>
	Object.entries(state.permanent.treeLevels).flatMap(([id, level]) => {
		const node = content.tree.get(id);
		return node && level > 0 ? [{ node, level }] : [];
	}),
);

export function hasTreeUnlock(state: GameState, content: Content, unlock: TreeUnlock): boolean {
	return ownedNodes(state, content).some(({ node }) => node.unlocks.includes(unlock));
}

/** Zero while the node isn't owned. */
export function nodeLevel(state: GameState, node: TreeNode): number {
	return countOf(state.permanent.treeLevels, node.id);
}

/** Infinity for a node that never ends. */
export function maxNodeLevel({ repeat }: TreeNode): number {
	return repeat ? (repeat.maxLevel ?? Infinity) : 1;
}

/** Why the next level can't be bought right now, or null when it can. */
export function nodeRefusal(
	state: GameState,
	node: TreeNode,
): Extract<Refusal, 'max-level' | 'locked' | 'too-expensive'> | null {
	const { treeLevels, renown } = state.permanent;
	if (nodeLevel(state, node) >= maxNodeLevel(node)) return 'max-level';
	if (node.requires.some((id) => countOf(treeLevels, id) === 0)) return 'locked';
	return renown.lt(nodePrice(state, node)) ? 'too-expensive' : null;
}

/** The Renown for the next level. Always whole, because Renown is shown without decimals. */
export function nodePrice(state: GameState, node: TreeNode): Num {
	return levelPrice(node.cost, node.repeat?.costGrowth ?? 1, nodeLevel(state, node)).round();
}

export const treeModifiers = keepLatest(treeParts, (state, content): ActiveModifier[] =>
	ownedNodes(state, content).flatMap(({ node, level }) =>
		node.modifiers.map((modifier) => atLevel(modifier, level)),
	),
);
