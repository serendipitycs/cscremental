import { describe, expect, it } from 'vitest';
import { groupCopies } from './group-copies.ts';

const origin = { kind: 'case', caseId: 'box' } as const;

describe('groupCopies', () => {
	it('counts copies with the same item and stars together', () => {
		expect(
			groupCopies([
				{ id: 1, itemId: 'a', stars: 1, origin },
				{ id: 2, itemId: 'a', stars: 2, origin },
				{ id: 3, itemId: 'a', stars: 1, origin },
			]),
		).toEqual([
			{ itemId: 'a', stars: 1, count: 2 },
			{ itemId: 'a', stars: 2, count: 1 },
		]);
	});
});
