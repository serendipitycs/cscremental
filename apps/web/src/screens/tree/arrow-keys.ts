/** Where a card is on the page. All cards have the same size. */
export interface CardPosition {
	readonly id: string;
	readonly branch: string;
	readonly x: number;
	readonly y: number;
}

const DIRECTIONS = {
	ArrowLeft: { along: 'x', across: 'y', sign: -1 },
	ArrowRight: { along: 'x', across: 'y', sign: 1 },
	ArrowUp: { along: 'y', across: 'x', sign: -1 },
	ArrowDown: { along: 'y', across: 'x', sign: 1 },
} as const;

/** Positions on the page are rounded, so cards of one row can differ by a fraction of a pixel. */
const SAME_LINE = 2;

/**
 * The card that a key moves to, or undefined to stay. Up and down visit every row of a branch, and
 * left and right every card of a row, so the keys reach every node in whatever layout is shown.
 */
export function cardForKey(
	key: string,
	fromId: string,
	cards: readonly CardPosition[],
): CardPosition | undefined {
	if (key === 'Home') return cards[0];
	if (key === 'End') return cards.at(-1);
	const from = cards.find(({ id }) => id === fromId);
	if (!from || !isArrow(key)) return undefined;

	const { along, across, sign } = DIRECTIONS[key];
	const distance = (card: CardPosition) => (card[along] - from[along]) * sign;
	const offset = (card: CardPosition) => Math.abs(card[across] - from[across]);
	const ahead = cards.filter((card) => distance(card) > SAME_LINE);

	const inBranch = ahead.filter(
		(card) => card.branch === from.branch && (along === 'y' || offset(card) <= SAME_LINE),
	);
	if (inBranch.length > 0) {
		const next = Math.min(...inBranch.map(distance));
		return nearest(
			inBranch.filter((card) => distance(card) <= next + SAME_LINE),
			offset,
		);
	}

	const span = (branch: string) => {
		const values = cards.filter((card) => card.branch === branch).map((card) => card[across]);
		return { start: Math.min(...values), end: Math.max(...values) };
	};
	const own = span(from.branch);
	const facing = ahead.filter((card) => {
		if (card.branch === from.branch) return false;
		const other = span(card.branch);
		return other.start <= own.end + SAME_LINE && other.end >= own.start - SAME_LINE;
	});
	return nearest(facing, (card) => distance(card) + offset(card));
}

function isArrow(key: string): key is keyof typeof DIRECTIONS {
	return Object.hasOwn(DIRECTIONS, key);
}

function nearest(
	cards: readonly CardPosition[],
	measure: (card: CardPosition) => number,
): CardPosition | undefined {
	return cards.toSorted((a, b) => measure(a) - measure(b))[0];
}
