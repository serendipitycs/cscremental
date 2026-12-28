import { describe, expect, it } from 'vitest';
import { cardForKey, type CardPosition } from './arrow-keys.ts';
import { BRANCHES, COLUMNS, layoutTree, type BranchLayout } from './layout.ts';
import { randomTree } from './tree.fixture.ts';

const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

const card = (id: string, branch: string, x: number, y: number): CardPosition => ({
	id,
	branch,
	x,
	y,
});

/** The four branches as a desktop shows them, two by two. */
function desktop(branches: readonly BranchLayout[]): CardPosition[] {
	return branches.flatMap(({ id, nodes }, index) =>
		nodes.map(({ node, row, x }) =>
			card(
				node.id,
				id,
				(x + (index % 2) * (COLUMNS + 0.2)) * 100,
				(row + Math.floor(index / 2) * 50) * 110,
			),
		),
	);
}

function reachable(cards: readonly CardPosition[]): Set<string> {
	const reached = new Set([cards[0]!.id]);
	for (const id of reached) {
		for (const key of ARROWS) {
			const next = cardForKey(key, id, cards);
			if (next) reached.add(next.id);
		}
	}
	return reached;
}

describe('cardForKey', () => {
	const cards = [
		card('root', 'range', 100, 0),
		card('left', 'range', 50, 110),
		card('right', 'range', 150, 110),
		card('team', 'team', 420, 0),
		card('team-low', 'team', 420, 330),
		card('vault', 'vault', 100, 500),
	];
	const move = (key: string, from: string) => cardForKey(key, from, cards)?.id;

	it('moves between the rows and along a row', () => {
		expect(move('ArrowDown', 'root')).toBe('left');
		expect(move('ArrowRight', 'left')).toBe('right');
		expect(move('ArrowUp', 'right')).toBe('root');
	});

	it('continues in the next branch at an edge, and stays at the end of the tree', () => {
		expect(move('ArrowRight', 'root')).toBe('team');
		expect(move('ArrowDown', 'left')).toBe('vault');
		expect(move('ArrowLeft', 'root')).toBeUndefined();
	});

	it('jumps to the ends and ignores other keys', () => {
		expect(move('Home', 'vault')).toBe('root');
		expect(move('End', 'root')).toBe('vault');
		expect(move('a', 'root')).toBeUndefined();
	});

	it('reaches every node of any tree, on a desktop and in a single branch', () => {
		for (let seed = 0; seed < 200; seed += 1) {
			const branches = layoutTree(randomTree(seed));
			const all = desktop(branches);
			expect(reachable(all).size, `seed ${seed}`).toBe(all.length);
			for (const { id } of BRANCHES) {
				const own = all.filter(({ branch }) => branch === id);
				if (own.length > 0) expect(reachable(own).size, `seed ${seed}, ${id}`).toBe(own.length);
			}
		}
	});
});
