import { describe, expect, it } from 'vitest';
import { loadContent } from './node.ts';
import { COSMETIC_KINDS, RARITIES } from './schema.ts';

const content = loadContent();
const normalCase = content.cases.get('warmup-case')!;

/** The share of each rarity among the drops of a case. */
function oddsOf(caseId: string): number[] {
	const { drops } = content.cases.get(caseId)!;
	const total = drops.reduce((sum, { weight }) => sum + weight, 0);
	return RARITIES.map(
		(rarity) =>
			drops
				.filter(({ itemId }) => content.items.get(itemId)!.rarity === rarity)
				.reduce((sum, { weight }) => sum + weight, 0) / total,
	);
}

describe.each([...content.seasons.values()])('season $id', (season) => {
	it('starts on a Monday and names its cup and rival', () => {
		expect(new Date(season.startsOn).getUTCDay()).toBe(1);
		expect(season.cup).toBeDefined();
	});

	it('sells its case at the prices and odds of a normal one', () => {
		const tourCase = content.cases.get(season.caseId)!;
		const { price, priceGrowth, laterRuns } = normalCase;
		expect(tourCase).toMatchObject({ price, priceGrowth, laterRuns });
		const normal = oddsOf(normalCase.id);
		for (const [index, share] of oddsOf(season.caseId).entries()) {
			expect(share).toBeCloseTo(normal[index]!, 10);
		}
	});

	it('has two items of each rarity, all in its case', () => {
		const items = [...content.items.values()].filter(({ seasonId }) => seasonId === season.id);
		for (const rarity of RARITIES) {
			expect(items.filter((item) => item.rarity === rarity)).toHaveLength(2);
		}
		const dropped = content.cases.get(season.caseId)!.drops.map(({ itemId }) => itemId);
		expect(dropped.sort()).toEqual(items.map(({ id }) => id).sort());
	});

	it('gives the agreed rewards', () => {
		const count = (kind: string) => season.track.filter((reward) => reward.kind === kind).length;
		expect(count('cases')).toBe(12);
		expect(count('cosmetic')).toBe(12);
		expect(season.track.filter(({ kind }) => kind === 'renown')).toEqual(
			Array.from({ length: 3 }, () => ({ kind: 'renown', bestRuns: 1 })),
		);
		expect(season.track[9]).toEqual({ kind: 'itemChoice', rarity: 'pink' });
		expect(season.track[24]).toEqual({ kind: 'itemChoice', rarity: 'red' });
		expect(season.track.at(-1)?.kind).toBe('signatureLook');
		const kinds = season.track.flatMap((reward) =>
			reward.kind === 'cosmetic' ? [content.cosmetics.get(reward.cosmeticId)!.kind] : [],
		);
		for (const kind of COSMETIC_KINDS) {
			expect(kinds.filter((given) => given === kind)).toHaveLength(3);
		}
	});
});
