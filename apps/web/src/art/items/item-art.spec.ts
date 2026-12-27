import type { Item } from '@cscremental/content';
import { loadContent } from '@cscremental/content/node';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ITEM_ART, ItemIcon } from './ItemIcon.tsx';
import { ItemPlate } from './ItemPlate.tsx';
import { RARITY_SHAPES } from './RarityMark.tsx';

const launchItems = [...loadContent().items.values()].filter(({ id }) => id.startsWith('launch-'));
const drawIcon = (itemId: string) => renderToStaticMarkup(createElement(ItemIcon, { itemId }));

describe('item art', () => {
	it('has a drawing for each launch item and no others', () => {
		expect(Object.keys(ITEM_ART).sort()).toEqual(launchItems.map(({ id }) => id).sort());
	});

	it('gives every item a different picture', () => {
		expect(new Set(Object.keys(ITEM_ART).map(drawIcon)).size).toBe(25);
	});

	it('has no id attributes, which would repeat when an icon is shown twice', () => {
		for (const itemId of Object.keys(ITEM_ART)) expect(drawIcon(itemId)).not.toMatch(/\sid=/);
	});

	it('shows a stand-in for an item without a drawing', () => {
		expect(drawIcon('placeholder-item-a')).toContain('<path');
		expect(drawIcon('constructor')).toBe(drawIcon('placeholder-item-a'));
	});

	it('gives every rarity a different shape', () => {
		expect(new Set(Object.values(RARITY_SHAPES)).size).toBe(5);
	});
});

describe('ItemPlate', () => {
	const item: Item = launchItems.find(({ id }) => id === 'launch-blade-gold')!;
	const drawPlate = (decorative: boolean) =>
		renderToStaticMarkup(createElement(ItemPlate, { item, decorative }));

	it('names the item and its rarity, unless the text is already beside it', () => {
		expect(drawPlate(false)).toContain('aria-label="Golden Hour, gold"');
		expect(drawPlate(true)).not.toContain('Golden Hour');
	});
});
