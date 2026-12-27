import { describe, expect, it } from 'vitest';
import { buildContent, ContentError, type ContentFiles } from './build.ts';
import { loadContent } from './node.ts';
import { roleSchema } from './schema.ts';

const item = (id: string) => ({
	id,
	name: id,
	description: 'Test',
	rarity: 'blue',
	slot: 'sidearm',
});
const node = (id: string, requires: string[]) => ({
	id,
	name: id,
	description: 'Test',
	branch: 'range',
	cost: '1',
	requires,
	modifiers: [{ stat: 'income', op: 'multiply', value: '1.1' }],
});
const lootCase = (drops: { itemId: string; weight: number }[]) => ({
	id: 'box',
	name: 'Box',
	description: 'Test',
	price: '1',
	drops,
});
const aimUpgrade = (id: string, requires: string[] = []) => ({
	id,
	name: id,
	description: 'Test',
	baseCost: '10',
	costGrowth: 1.46,
	requires,
	modifiers: [{ stat: 'hitPay', op: 'multiply', value: '1.31' }],
});
const seat = (id: string, order: number, opensAfter?: object) => ({
	id,
	name: id,
	description: 'Test',
	order,
	baseCost: '1.2e4',
	costGrowth: 1.15,
	incomePerLevel: '9.6',
	milestones: [
		{ level: 10, multiplier: 2 },
		{ level: 25, multiplier: 2 },
	],
	opensAfter,
});
const cup = (id: string, order: number, recruitsNeeded: number) => ({
	id,
	name: id,
	description: 'Test',
	order,
	entryFee: '6.5e4',
	seconds: 60,
	recruitsNeeded,
	needsPlayer: true,
	incomeMultiplier: 1.5,
});
const trait = (id: string) => ({
	id,
	name: id,
	description: 'Test',
	modifier: { stat: 'cupTime', op: 'multiply', value: '0.95' },
});
/** Four aliases for each role, which is the least the game needs. */
const aliases = Array.from({ length: 20 }, (_, index) => ({
	id: `alias-${String(index + 1).padStart(3, '0')}`,
	alias: `Test_${index + 1}-`,
	role: roleSchema.options[index % 5],
	tier: (index % 3) + 1,
}));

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

	it('accepts items with a slot and side effect, cases with rising prices and repeatable nodes', () => {
		const sideEffect = { stat: 'focusGain', op: 'multiply', value: '1.02' };
		const laterRuns = { feeShare: 0.0005, priceGrowth: 1.6 };
		const content = buildContent({
			'items/a.json': { ...item('a'), slot: 'sidearm', sideEffect },
			'cases/box.json': {
				...lootCase([{ itemId: 'a', weight: 1 }]),
				priceGrowth: 2.5,
				laterRuns,
				opensAfterCupId: 'duo',
			},
			'cups/duo.json': { ...cup('duo', 1, 0), rewardCaseId: 'box' },
			'tree/a.json': {
				...node('a', []),
				branch: 'vault',
				repeat: { costGrowth: 2 },
				unlocks: ['bulkOpening'],
				opensSlot: 'gloves',
			},
		});
		expect(content.items.get('a')).toMatchObject({ slot: 'sidearm', sideEffect });
		expect(content.cases.get('box')).toMatchObject({ priceGrowth: 2.5, laterRuns });
		expect(content.tree.get('a')).toMatchObject({ repeat: { costGrowth: 2 } });
		expect(issuesOf({ 'items/a.json': { ...item('a'), slot: 'boots' } })).toHaveLength(1);
	});

	it('rejects tree nodes and levels that do nothing', () => {
		const empty = { ...node('a', []), modifiers: [] };
		const slot = { ...empty, opensSlot: 'gloves' };
		expect(issuesOf({ 'tree/a.json': empty })).toEqual([
			'tree/a.json: needs at least one modifier, unlock or slot',
		]);
		expect(issuesOf({ 'tree/a.json': slot })).toEqual([]);
		expect(issuesOf({ 'tree/a.json': { ...slot, repeat: { costGrowth: 2 } } })).toEqual([
			'tree/a.json: needs a modifier to repeat, because later levels would do nothing',
		]);
	});

	it('needs a slot for every item and a branch for every tree node', () => {
		expect(issuesOf({ 'items/a.json': { ...item('a'), slot: undefined } })).toHaveLength(1);
		expect(issuesOf({ 'tree/a.json': { ...node('a', []), branch: undefined } })).toHaveLength(1);
	});

	it('rejects unknown cups and cases', () => {
		expect(
			issuesOf({
				'items/a.json': item('a'),
				'cases/box.json': { ...lootCase([{ itemId: 'a', weight: 1 }]), opensAfterCupId: 'ghost' },
				'cups/duo.json': { ...cup('duo', 1, 0), rewardCaseId: 'ghost' },
			}),
		).toEqual(['cases/box.json: unknown cup "ghost"', 'cups/duo.json: unknown case "ghost"']);
	});
});

describe('aim range content', () => {
	const target = { name: 'Target', description: 'Test', seconds: 2, bodyRadius: 7 };
	const plate = { ...target, id: 'plate', share: 0.17, hits: 3 };
	const runner = {
		...target,
		id: 'runner',
		headRadius: 3,
		share: 0.17,
		focusMultiplier: 2,
		touchSpeed: 0.67,
		touchMargin: 4,
	};

	it('accepts each target type with its own fields, and an unlock for it in the tree', () => {
		const content = buildContent({
			'targets/standard.json': { ...target, id: 'standard', headRadius: 3 },
			'targets/plate.json': plate,
			'targets/pair.json': {
				...target,
				id: 'pair',
				headRadius: 3,
				share: 0.17,
				windowSeconds: 1,
				touchWindowSeconds: 1.5,
			},
			'targets/runner.json': runner,
			'tree/plates.json': { ...node('plates', []), modifiers: [], unlocks: ['plateTargets'] },
			'tree/pairs.json': { ...node('pairs', []), modifiers: [], unlocks: ['pairTargets'] },
			'tree/runners.json': { ...node('runners', []), modifiers: [], unlocks: ['runnerTargets'] },
		});
		expect(content.targets.size).toBe(4);
		expect(issuesOf({ 'targets/plate.json': { ...plate, headRadius: 3 } })).toHaveLength(1);
		expect(issuesOf({ 'targets/drone.json': { ...plate, id: 'drone' } })).toHaveLength(1);
	});

	it('keeps room for standard targets', () => {
		expect(
			issuesOf({
				'targets/plate.json': { ...plate, share: 0.5 },
				'targets/runner.json': { ...runner, share: 0.5 },
			}),
		).toEqual(['targets: shares leave no room for standard targets']);
	});

	it('lets only the tree raise extra cases from aiming, and at most to the limit', () => {
		const modifiers = [{ stat: 'rangeCases', op: 'add', value: '0.02' }];
		const steps = (maxLevel?: number) => ({
			'tree/a.json': { ...node('a', []), modifiers, repeat: { costGrowth: 2, maxLevel } },
		});
		expect(issuesOf(steps(5))).toEqual([]);
		expect(issuesOf(steps(6))).toHaveLength(1);
		expect(issuesOf(steps())).toHaveLength(1);
		expect(issuesOf({ 'aim-upgrades/a.json': { ...aimUpgrade('a'), modifiers } })).toEqual([
			'aim-upgrades/a.json: modifiers.0: only the tree may change rangeCases',
		]);
	});
});

describe('first run content', () => {
	const afterCup = (cupId: string) => ({ kind: 'cup', cupId });

	it('orders seats and cups by when they open', () => {
		const content = buildContent({
			'aim-upgrades/hold.json': { ...aimUpgrade('hold'), unlocks: ['holdToFire'] },
			'seats/entry.json': seat('entry', 3, afterCup('trio')),
			'seats/support.json': seat('support', 2, afterCup('duo')),
			'seats/sniper.json': seat('sniper', 1, { kind: 'aimUpgrade', aimUpgradeId: 'hold' }),
			'cups/duo.json': cup('duo', 1, 1),
			'cups/big.json': cup('big', 3, 3),
			'cups/trio.json': cup('trio', 2, 2),
		});
		expect([...content.seats.keys()]).toEqual(['sniper', 'support', 'entry']);
		expect([...content.cups.keys()]).toEqual(['duo', 'trio', 'big']);
	});

	it('rejects a seat that is not one of the five roles', () => {
		expect(issuesOf({ 'seats/coach.json': seat('coach', 1) })).toHaveLength(1);
	});

	it('rejects a cup that needs more recruits than the seats open by then', () => {
		expect(
			issuesOf({
				'seats/entry.json': seat('entry', 1),
				'seats/support.json': seat('support', 2, afterCup('duo')),
				'cups/duo.json': cup('duo', 1, 2),
			}),
		).toEqual(['cups/duo.json: needs 2 recruits, but seats open by then: 1']);
	});

	it('rejects unknown references and repeated orders', () => {
		expect(
			issuesOf({
				'seats/entry.json': seat('entry', 1, afterCup('ghost')),
				'seats/support.json': seat('support', 1, { kind: 'aimUpgrade', aimUpgradeId: 'ghost' }),
			}),
		).toEqual([
			'seats/entry.json: unknown cup "ghost"',
			'seats/support.json: unknown aim upgrade "ghost"',
			'seats: order 1 is used twice',
		]);
	});

	it('rejects milestones that do not go up', () => {
		const milestones = [
			{ level: 10, multiplier: 2 },
			{ level: 10, multiplier: 2 },
		];
		expect(issuesOf({ 'seats/entry.json': { ...seat('entry', 1), milestones } })).toEqual([
			'seats/entry.json: milestones: levels must go up',
		]);
	});

	it('rejects aim upgrades that do nothing or can never be bought', () => {
		const empty = { ...aimUpgrade('a'), modifiers: [], maxLevel: 1 };
		const reload = { ...empty, unlocks: ['autoReload'] };
		expect(issuesOf({ 'aim-upgrades/a.json': empty })).toEqual([
			'aim-upgrades/a.json: needs at least one modifier or unlock',
		]);
		expect(issuesOf({ 'aim-upgrades/a.json': reload })).toEqual([]);
		expect(issuesOf({ 'aim-upgrades/a.json': { ...reload, maxLevel: undefined } })).toEqual([
			'aim-upgrades/a.json: needs maxLevel 1, because later levels would do nothing',
		]);
		expect(issuesOf({ 'aim-upgrades/a.json': aimUpgrade('a', ['a', 'ghost']) })).toEqual([
			'aim-upgrades/a.json: unknown aim upgrade "ghost"',
			'aim-upgrades/a.json: can never be bought because its requirements form a cycle',
		]);
	});
});

describe('recruit content', () => {
	const issuesOfAliases = (list: unknown[]) =>
		issuesOf({ 'recruits/aliases.json': { aliases: list } });
	const [first, ...rest] = aliases;

	it('loads aliases from one file and traits from one file each', () => {
		const content = buildContent({
			'recruits/aliases.json': { aliases: [...aliases].reverse() },
			'recruits/traits/quick.json': trait('quick'),
		});
		expect([...content.aliases.keys()]).toEqual(aliases.map(({ id }) => id));
		expect(content.traits.get('quick')?.modifier.stat).toBe('cupTime');
	});

	it('rejects files in the wrong place', () => {
		expect(issuesOf({ 'recruits/quick.json': trait('quick') })).toHaveLength(1);
		expect(issuesOf({ 'recruits/traits/old/quick.json': trait('quick') })).toHaveLength(1);
	});

	it('rejects repeated ids and aliases', () => {
		expect(issuesOfAliases([...aliases, { ...first, alias: 'Other' }])).toEqual([
			'recruits/aliases.json: id "alias-001" is used twice',
		]);
		expect(issuesOfAliases([...aliases, { ...first, id: 'alias-999', alias: 'TEST_1-' }])).toEqual([
			'recruits/aliases.json: alias "test_1-" is listed twice',
		]);
	});

	it('rejects ids that show the alias, and fields that are not part of the game', () => {
		expect(issuesOfAliases([{ ...first, id: 'test-1' }, ...rest])).toHaveLength(1);
		expect(issuesOfAliases([{ ...first, note: 'Research' }, ...rest])).toHaveLength(1);
	});

	it('needs enough aliases to offer three new ones in every run', () => {
		expect(issuesOfAliases(rest)).toEqual([
			'recruits/aliases.json: role "entry" has 3 aliases and needs 4',
		]);
	});
});
