import { describe, expect, it } from 'vitest';
import { groupCopies } from './group-copies.ts';

describe('groupCopies', () => {
	it('counts copies with the same item and stars together', () => {
		expect(
			groupCopies([
				{ id: 1, itemId: 'a', stars: 1 },
				{ id: 2, itemId: 'a', stars: 2 },
				{ id: 3, itemId: 'a', stars: 1 },
			]),
		).toEqual([
			{ itemId: 'a', stars: 1, count: 2 },
			{ itemId: 'a', stars: 2, count: 1 },
		]);
	});
});
