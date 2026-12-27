import { describe, expect, it } from 'vitest';
import { buildContent, ContentError, type ContentFiles } from './build.ts';
import { loadContent } from './node.ts';

const item = (id: string) => ({ id, name: id, description: 'Test', rarity: 'blue' });
const node = (id: string, requires: string[]) => ({
	id,
	name: id,
	description: 'Test',
	cost: '1',
	requires,
	effects: [],
});
const lootCase = (drops: { itemId: string; weight: number }[]) => ({
	id: 'box',
	name: 'Box',
	description: 'Test',
	price: '1',
	drops,
});

function issuesOf(files: ContentFiles): readonly string[] {
	try {
		buildContent(files);
	} catch (error) {
		if (error instanceof ContentError) return error.issues;
		throw error;
	}
	return [];
}

describe('content', () => {
	it('loads the shipped data', () => {
		expect(loadContent().items.size).toBeGreaterThan(0);
	});

	it('orders entries by id whatever order the files arrive in', () => {
		const content = buildContent({ 'items/b.json': item('b'), 'items/a.json': item('a') });
		expect([...content.items.keys()]).toEqual(['a', 'b']);
	});

	it('reports every broken file at once', () => {
		const issues = issuesOf({
			'items/a.json': { ...item('a'), naem: 'typo' },
			'items/b.json': item('other'),
			'skins/c.json': item('c'),
		});
		expect(issues).toHaveLength(3);
		expect(issues.join('\n')).toMatch(/skins\/c\.json[\s\S]*items\/a\.json[\s\S]*items\/b\.json/);
	});

	it('accepts an optional season and only the five rarities', () => {
		const { items } = buildContent({
			'items/a.json': { ...item('a'), rarity: 'gold', seasonId: 'season-one' },
			'items/b.json': item('b'),
		});
		expect(items.get('a')).toMatchObject({ rarity: 'gold', seasonId: 'season-one' });
		expect(items.get('b')?.seasonId).toBeUndefined();
		expect(issuesOf({ 'items/a.json': { ...item('a'), rarity: 'green' } })).toHaveLength(1);
		expect(issuesOf({ 'items/a.json': { ...item('a'), rarity: undefined } })).toHaveLength(1);
	});

	it('rejects unknown and repeated drops', () => {
		const drop = { itemId: 'ghost', weight: 1 };
		expect(issuesOf({ 'cases/box.json': lootCase([drop, drop]) })).toEqual([
			'cases/box.json: unknown item "ghost"',
			'cases/box.json: unknown item "ghost"',
			'cases/box.json: item "ghost" is listed twice',
		]);
	});

	it('rejects tree nodes with unknown or circular requirements', () => {
		expect(issuesOf({ 'tree/a.json': node('a', ['ghost']) })).toEqual([
			'tree/a.json: unknown node "ghost"',
		]);
		expect(
			issuesOf({ 'tree/a.json': node('a', ['b']), 'tree/b.json': node('b', ['a']) }),
		).toHaveLength(2);
	});
});
