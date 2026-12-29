import type { OwnedCopy, Stars } from '@cscremental/sim';
import { sampleContent } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { bestCopy, summarize } from './summary.ts';

const copy = (id: number, itemId: string, wear = 0.6, stars: Stars = 1): OwnedCopy => ({
	id,
	itemId,
	stars,
	wear,
	origin: { kind: 'case', caseId: 'box' },
	locked: false,
});
const summary = (copies: OwnedCopy[], upgradedIds: number[] = [], inventory = copies) =>
	summarize({ copies, upgradedIds }, inventory, sampleContent);

describe('summarize', () => {
	it('counts every drop by rarity', () => {
		const { totals } = summary([
			copy(1, 'blue-blade'),
			copy(2, 'blue-gloves'),
			copy(3, 'red-blade'),
		]);
		expect(totals.map(({ count }) => count)).toEqual([2, 0, 0, 1, 0]);
	});

	it('lists everything pink or better, rarest first, with the best wear', () => {
		const { rare } = summary([
			copy(1, 'pink-blade', 0.4),
			copy(2, 'purple-blade'),
			copy(3, 'gold-emblem', 0.9),
			copy(4, 'pink-blade', 0.02),
		]);
		expect(rare.map(({ item, count, bestWear }) => [item.id, count, bestWear])).toEqual([
			['gold-emblem', 1, 0.9],
			['pink-blade', 2, 0.02],
		]);
	});

	it('lists Factory New copies of common items once', () => {
		const { mint } = summary([
			copy(1, 'blue-blade', 0.04),
			copy(2, 'blue-blade', 0.5),
			copy(3, 'pink-blade', 0.01),
		]);
		expect(mint.map(({ item, count }) => [item.id, count])).toEqual([['blue-blade', 1]]);
	});

	it('shows improved items as they are now, without copies used up since', () => {
		const inventory = [copy(9, 'blue-blade', 0.1, 3), copy(5, 'blue-gloves', 0.1, 2)];
		const { improved } = summary([copy(20, 'blue-blade')], [7, 9, 9], inventory);
		expect(improved.map(({ copy }) => [copy.itemId, copy.stars])).toEqual([['blue-blade', 3]]);
	});
});

it('bestCopy prefers rarity over wear', () => {
	const copies = [
		copy(1, 'blue-blade', 0.01),
		copy(2, 'red-blade', 0.9),
		copy(3, 'red-gloves', 0.3),
	];
	expect(bestCopy(copies, sampleContent)?.id).toBe(3);
	expect(bestCopy([], sampleContent)).toBeUndefined();
});
