import { loadBundledContent } from '@cscremental/content/bundled';
import { describe, expect, it } from 'vitest';
import { exchangeItems, spareProgress } from './exchange.ts';

describe('spareProgress', () => {
	it.each([
		[0, 0, 0],
		[29, 0, 29],
		[30, 1, 0],
		[124, 4, 4],
	])('splits %i copies into %i items and %i left', (count, ready, rest) => {
		expect(spareProgress(count)).toEqual({ ready, rest });
	});
});

describe('exchangeItems', () => {
	const content = loadBundledContent();

	it('offers the next rarity', () => {
		const items = exchangeItems(content, 'blue');
		expect(items.length).toBeGreaterThan(0);
		expect(new Set(items.map(({ rarity }) => rarity))).toEqual(new Set(['purple']));
	});

	it('leaves out items of a season', () => {
		const [item] = exchangeItems(content, 'blue');
		const seasonal = { ...item!, id: 'seasonal', seasonId: 'season-one' };
		const items = new Map([...content.items, [seasonal.id, seasonal]]);
		expect(exchangeItems({ ...content, items }, 'blue')).toEqual(exchangeItems(content, 'blue'));
	});

	it('has nothing after gold', () => {
		expect(exchangeItems(content, 'gold')).toEqual([]);
	});
});
