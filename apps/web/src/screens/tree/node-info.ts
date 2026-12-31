import type { Content, Modifier, TreeNode } from '@cscremental/content';
import {
	maxNodeLevel,
	nodeLevel,
	nodePrice,
	nodeRefusal,
	num,
	treeModifiers,
	type GameState,
	type Num,
} from '@cscremental/sim';

/** Why the next level can't be bought, or that it can. */
export type NodeStatus = NonNullable<ReturnType<typeof nodeRefusal>> | 'affordable';

export interface NodeInfo {
	readonly node: TreeNode;
	readonly level: number;
	/** Infinity for a node without a limit. */
	readonly maxLevel: number;
	/** Renown for the next level. */
	readonly price: Num;
	/** Required nodes that the player doesn't own yet, from any branch. */
	readonly missing: readonly TreeNode[];
	readonly status: NodeStatus;
}

export function describeNode(state: GameState, content: Content, node: TreeNode): NodeInfo {
	return {
		node,
		level: nodeLevel(state, node),
		maxLevel: maxNodeLevel(node),
		price: nodePrice(state, node),
		missing: node.requires
			.flatMap((id) => content.tree.get(id) ?? [])
			.filter((required) => nodeLevel(state, required) === 0),
		status: nodeRefusal(state, node) ?? 'affordable',
	};
}

/** The node to show first: one the player can buy, or else the next one to save for. */
export function suggestNode(infos: readonly NodeInfo[]): NodeInfo | undefined {
	return (
		infos.find(({ status }) => status === 'affordable') ??
		infos.find(({ status }) => status === 'too-expensive') ??
		infos[0]
	);
}

/** Such as "Level 3 of 5". Null for a node that is simply owned or not. */
export function levelText({ level, maxLevel }: NodeInfo): string | null {
	if (maxLevel === 1) return null;
	return maxLevel === Infinity ? `Level ${level}` : `Level ${level} of ${maxLevel}`;
}

export interface Effect {
	readonly label: string;
	/** Null before the first level. */
	readonly now: string | null;
	/** Null at the last level. */
	readonly next: string | null;
}

const STATS: Record<Modifier['stat'], { readonly label: string; readonly addedAs?: string }> = {
	hitPay: { label: 'Pay per hit' },
	fireRate: { label: 'Fire rate' },
	focusGain: { label: 'Focus speed' },
	rangeCases: { label: 'Extra cases from aiming', addedAs: '%' },
	income: { label: 'All income' },
	startingIncome: { label: 'Starting income' },
	caliberGain: { label: 'Caliber per cup' },
	cupFee: { label: 'Cup prices' },
	cupTime: { label: 'Cup time' },
	caseLuck: { label: 'Chance of rare drops' },
	awayIncome: { label: 'Income while closed', addedAs: '%' },
	awayHours: { label: 'Time earning while closed', addedAs: ' h' },
	extraTargets: { label: 'Targets on the range' },
	headHitbox: { label: 'Headshot area', addedAs: '%' },
	bonusBots: { label: 'Bonus bots', addedAs: '%' },
};

/** What this node alone gives at its current level and at the next one. */
export function describeEffects(
	{ node, level, maxLevel }: NodeInfo,
	state: GameState,
	content: Content,
	multiplierText: (value: Num) => string,
): Effect[] {
	const textsAt = (atLevel: number) => {
		const permanent = { ...state.permanent, treeLevels: { [node.id]: atLevel } };
		return treeModifiers({ ...state, permanent }, content).map(({ stat, op, value }) =>
			op === 'add'
				? addedText(value, STATS[stat].addedAs, multiplierText)
				: multipliedText(value, multiplierText),
		);
	};
	const now = level > 0 ? textsAt(level) : [];
	const next = level < maxLevel ? textsAt(level + 1) : [];
	return node.modifiers.map(({ stat }, index) => ({
		label: STATS[stat].label,
		now: now[index] ?? null,
		next: next[index] ?? null,
	}));
}

/** Reuses the text of a multiplier, because that drops trailing zeros and knows the notation. */
function addedText(value: Num, unit = '', multiplierText: (value: Num) => string): string {
	const shown = unit === '%' ? value.mul(100) : value;
	return `${multiplierText(shown).replace('×', '+')}${unit}`;
}

function multipliedText(value: Num, multiplierText: (value: Num) => string): string {
	if (value.gte(1)) return multiplierText(value);
	// Close to zero, a percentage would round to 100% and read as free.
	if (value.lt(0.1)) return multiplierText(num(1).div(value)).replace('×', '÷');
	return `${multiplierText(num(1).sub(value).mul(100)).replace('×', '−')}%`;
}
