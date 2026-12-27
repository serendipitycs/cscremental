import { describe, expect, it } from 'vitest';
import { groupCopies } from './group-copies.ts';

const rest = { wear: 0.5, origin: { kind: 'case', caseId: 'box' }, locked: false } as const;

describe('groupCopies', () => {
	it('counts copies with the same item and stars together', () => {
		expect(
			groupCopies([
				{ id: 1, itemId: 'a', stars: 1, ...rest },
				{ id: 2, itemId: 'a', stars: 2, ...rest },
				{ id: 3, itemId: 'a', stars: 1, ...rest },
			]),
		).toEqual([
			{ itemId: 'a', stars: 1, count: 2 },
			{ itemId: 'a', stars: 2, count: 1 },
		]);
	});
});
