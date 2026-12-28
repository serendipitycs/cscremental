import type { Content, TreeNode } from '@cscremental/content';
import { num } from '@cscremental/sim';

export type BranchId = TreeNode['branch'];

export const BRANCHES = [
	{ id: 'range', name: 'Range' },
	{ id: 'team', name: 'Team' },
	{ id: 'business', name: 'Business' },
	{ id: 'vault', name: 'Vault' },
] as const satisfies readonly { readonly id: BranchId; readonly name: string }[];

/** Three cards still fit side by side on a phone. */
export const COLUMNS = 3;
/** In rem, so that the tree grows with the text size. */
export const ROW_HEIGHT = 7;
export const CARD_HEIGHT = 5.5;

export interface PlacedNode {
	readonly node: TreeNode;
	readonly row: number;
	/** The left edge in columns. It can be a fraction, which centers a card under its parents. */
	readonly x: number;
}

export interface TreeLink {
	readonly from: string;
	readonly to: string;
	/** An SVG path. Its units are columns across and rem down. */
	readonly path: string;
}

export interface BranchLayout {
	readonly id: BranchId;
	readonly name: string;
	/** From top to bottom and left to right. */
	readonly nodes: readonly PlacedNode[];
	/** Only between nodes of this branch. */
	readonly links: readonly TreeLink[];
	readonly rows: number;
}

/** Places every node below the nodes it requires. Branches without nodes are left out. */
export function layoutTree(tree: Content['tree']): BranchLayout[] {
	return BRANCHES.map(({ id, name }) => {
		const nodes = placeNodes([...tree.values()].filter(({ branch }) => branch === id));
		const rows = Math.max(0, ...nodes.map(({ row }) => row + 1));
		return { id, name, nodes, links: drawLinks(nodes), rows };
	}).filter(({ nodes }) => nodes.length > 0);
}

function placeNodes(nodes: readonly TreeNode[]): PlacedNode[] {
	const placed = new Map<string, PlacedNode>();
	let row = 0;
	for (const level of splitByDepth(nodes)) {
		level.sort((a, b) => num(a.cost).cmp(b.cost) || (a.id < b.id ? -1 : 1));
		for (let start = 0; start < level.length; start += COLUMNS) {
			const wanted = level
				.slice(start, start + COLUMNS)
				.map((node) => ({ node, x: averageX(node, placed) }))
				.sort((a, b) => a.x - b.x);
			const xs = spread(wanted.map(({ x }) => x));
			wanted.forEach(({ node }, index) => placed.set(node.id, { node, row, x: xs[index]! }));
			row += 1;
		}
	}
	return [...placed.values()];
}

/** Each group holds the nodes whose longest chain of requirements in this branch is equally long. */
function splitByDepth(nodes: readonly TreeNode[]): TreeNode[][] {
	const byId = new Map(nodes.map((node) => [node.id, node]));
	const depths = new Map<string, number>();
	const depthOf = (node: TreeNode): number => {
		const known = depths.get(node.id);
		if (known !== undefined) return known;
		const parents = node.requires.flatMap((id) => byId.get(id) ?? []);
		const depth = Math.max(-1, ...parents.map(depthOf)) + 1;
		depths.set(node.id, depth);
		return depth;
	};

	const levels: TreeNode[][] = [];
	for (const node of nodes) (levels[depthOf(node)] ??= []).push(node);
	return levels;
}

function averageX(node: TreeNode, placed: ReadonlyMap<string, PlacedNode>): number {
	const parents = node.requires.flatMap((id) => placed.get(id) ?? []);
	if (parents.length === 0) return (COLUMNS - 1) / 2;
	return parents.reduce((sum, { x }) => sum + x, 0) / parents.length;
}

/** Moves cards that would overlap apart, as evenly as possible, and keeps them in the branch. */
function spread(wanted: readonly number[]): number[] {
	const xs: number[] = [];
	for (const x of wanted) xs.push(Math.max(x, (xs.at(-1) ?? -Infinity) + 1));
	const shift = xs.reduce((sum, x, index) => sum + wanted[index]! - x, 0) / xs.length;
	return xs.map((x, index) => Math.min(Math.max(x + shift, index), COLUMNS - xs.length + index));
}

function drawLinks(nodes: readonly PlacedNode[]): TreeLink[] {
	const byId = new Map(nodes.map((placed) => [placed.node.id, placed]));
	return nodes.flatMap((child) =>
		child.node.requires.flatMap((id) => {
			const parent = byId.get(id);
			return parent ? [{ from: id, to: child.node.id, path: drawLink(parent, child, nodes) }] : [];
		}),
	);
}

/** Curves between rows, and runs straight down beside the cards of any row in between. */
function drawLink(parent: PlacedNode, child: PlacedNode, nodes: readonly PlacedNode[]): string {
	let x = parent.x + 0.5;
	let y = parent.row * ROW_HEIGHT + CARD_HEIGHT;
	let path = `M${x} ${y}`;
	const curveTo = (nextX: number, nextY: number) => {
		const middle = (y + nextY) / 2;
		path += `C${x} ${middle} ${nextX} ${middle} ${nextX} ${nextY}`;
		x = nextX;
		y = nextY;
	};
	const childX = child.x + 0.5;
	for (let row = parent.row + 1; row < child.row; row += 1) {
		curveTo(findGap(nodes, row, childX), row * ROW_HEIGHT);
		y += CARD_HEIGHT;
		path += `V${y}`;
	}
	curveTo(childX, child.row * ROW_HEIGHT);
	return path;
}

/** The place nearest to `x` where a line can pass a row without crossing a card. */
export function findGap(nodes: readonly PlacedNode[], row: number, x: number): number {
	const cards = nodes.filter((placed) => placed.row === row);
	const gaps = [x, ...cards.flatMap((card) => [card.x, card.x + 1])].filter((gap) =>
		cards.every((card) => gap <= card.x || gap >= card.x + 1),
	);
	return gaps.reduce((best, gap) => (Math.abs(gap - x) < Math.abs(best - x) ? gap : best));
}
