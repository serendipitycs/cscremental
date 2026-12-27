import type { OwnedCopy, Stars } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { countCombines, planCombines, wearAfter } from './combine.ts';

const copy = (id: number, wear: number, change: Partial<OwnedCopy> = {}): OwnedCopy => ({
	id,
	itemId: 'blue-sidearm',
	stars: 1,
	wear,
	origin: { kind: 'case', caseId: 'box' },
	locked: false,
	...change,
});
const ids = (copies: readonly OwnedCopy[], worn: readonly number[] = []) =>
	planCombines(copies, new Set(worn)).map((combine) => combine.map(({ id }) => id));

describe('planCombines', () => {
	it('raises the copy with the best wear and uses up the most worn ones', () => {
		expect(ids([copy(1, 0.5), copy(2, 0.1), copy(3, 0.9), copy(4, 0.3)])).toEqual([[2, 3, 1]]);
	});

	it('keeps the best wears apart when it combines more than once', () => {
		const copies = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6].map((wear, id) => copy(id, wear));
		const plan = planCombines(copies, new Set());
		expect(plan.map(wearAfter)).toEqual([0.1, 0.2]);
	});

	it('raises a copy in a loadout first and never uses one up', () => {
		const copies = [copy(1, 0.9), copy(2, 0.1), copy(3, 0.2)];
		expect(ids(copies, [1])).toEqual([[1, 3, 2]]);
		expect(ids(copies, [1, 2])).toEqual([]);
	});

	it('leaves locked copies and 5-star copies alone', () => {
		expect(ids([copy(1, 0.1, { locked: true }), copy(2, 0.2), copy(3, 0.3)])).toEqual([]);
		expect(ids([1, 2, 3].map((id) => copy(id, 0.1, { stars: 5 })))).toEqual([]);
	});

	it('never uses a copy twice, whatever the numbers of worn and loose ones', () => {
		for (let wornCount = 0; wornCount <= 5; wornCount++) {
			for (let looseCount = 0; looseCount <= 20; looseCount++) {
				const copies = Array.from({ length: wornCount + looseCount }, (_, id) =>
					copy(id, ((id * 7) % 25) / 25, { stars: 2 as Stars }),
				);
				const worn = new Set(copies.slice(0, wornCount).map(({ id }) => id));
				const plan = planCombines(copies, worn);
				const used = plan.flat();
				expect(new Set(used).size).toBe(used.length);
				expect(used).not.toContain(undefined);
				expect(plan).toHaveLength(countCombines(copies, worn));
				expect(plan.flatMap(([, ...usedUp]) => usedUp).some(({ id }) => worn.has(id))).toBe(false);
			}
		}
	});
});
