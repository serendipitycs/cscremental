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

	it('gives no upgrade, tree node or contract the name of another', () => {
		const { aimUpgrades, tree, contracts } = loadContent();
		const names = [aimUpgrades, tree, contracts].flatMap((entries) =>
			[...entries.values()].map(({ name }) => name),
		);
		expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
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

	it('accepts only the five rarities', () => {
		const { items } = buildContent({ 'items/a.json': { ...item('a'), rarity: 'gold' } });
		expect(items.get('a')).toMatchObject({ rarity: 'gold' });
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

describe('contract and season content', () => {
	const contract = (id: string, change: object = {}) => ({
		id,
		name: id,
		description: 'Test',
		cadence: 'daily',
		type: 'team',
		goal: { kind: 'cups', target: 2 },
		...change,
	});
	const weekly = (id: string, change: object = {}) =>
		contract(id, { cadence: 'weekly', ...change });
	const filesOf = (kind: string, entries: readonly { readonly id: string }[]): ContentFiles =>
		Object.fromEntries(entries.map((entry) => [`${kind}/${entry.id}.json`, entry]));

	const weeklies = [1, 2, 3, 4, 5, 6].map((week) => `week-${week}`);
	const dailies = [1, 2, 3, 4, 5, 6, 7].map((number) => contract(`daily-${number}`));
	const cosmetic = (id: string, kind: string) => ({ id, name: id, description: 'Test', kind });
	const cosmeticKinds = ['badgeFrame', 'rangeBackdrop', 'targetLook', 'hitEffect'];
	const cosmeticsOf = (seasonId: string) =>
		cosmeticKinds.map((kind) => cosmetic(`${seasonId}-${kind.toLowerCase()}`, kind));
	const signatureOf = (seasonId: string) => ({
		kind: 'signatureLook',
		cosmeticIds: cosmeticsOf(seasonId).map(({ id }) => id),
	});
	/** Tiers that end with these rewards. The ones before give cases. */
	const trackOf = (...rewards: object[]) => [
		...Array.from({ length: 30 - rewards.length }, () => ({ kind: 'cases', count: 1 })),
		...rewards,
	];
	const season = (id: string, startsOn: string, change: object = {}) => ({
		id,
		name: id,
		description: 'Test',
		startsOn,
		caseId: `${id}-box`,
		weeklies,
		track: trackOf(signatureOf(id)),
		...change,
	});
	const laterRuns = { feeShare: 0.0005, priceGrowth: 1.6 };
	const tourCase = (id: string, itemId: string) => ({
		...lootCase([{ itemId, weight: 1 }]),
		id,
		laterRuns,
	});
	const base: ContentFiles = {
		...filesOf('contracts', [...dailies, ...weeklies.map((id) => weekly(id))]),
	};
	const withSeasons = (...seasons: ReturnType<typeof season>[]) => ({
		...base,
		...filesOf(
			'items',
			seasons.map(({ id }) => ({ ...item(`${id}-item`), seasonId: id })),
		),
		...filesOf(
			'cases',
			seasons.map(({ id }) => tourCase(`${id}-box`, `${id}-item`)),
		),
		...filesOf(
			'cosmetics',
			seasons.flatMap(({ id }) => cosmeticsOf(id)),
		),
		...filesOf('seasons', seasons),
	});

	it('orders seasons by their first day', () => {
		const content = buildContent(
			withSeasons(season('a-second', '2027-02-22'), season('b-first', '2027-01-11')),
		);
		expect([...content.seasons.keys()]).toEqual(['b-first', 'a-second']);
	});

	it('lets a season name its Tour cup and the rival there', () => {
		const cup = { name: 'Harbor Cup', rival: { name: 'Gulls', description: 'Test' } };
		const content = buildContent(withSeasons(season('one', '2027-01-11', { cup })));
		expect(content.seasons.get('one')?.cup).toEqual(cup);
		const nameless = season('one', '2027-01-11', { cup: { name: 'Harbor Cup' } });
		expect(issuesOf(withSeasons(nameless))).toEqual([
			'seasons/one.json: cup.rival: Invalid input: expected object, received undefined',
		]);
	});

	it('rejects seasons that overlap, also across a year and a leap day', () => {
		const pair = (first: string, second: string) =>
			issuesOf(withSeasons(season('one', first), season('two', second)));
		expect(pair('2027-01-11', '2027-02-21')).toEqual([
			'seasons/two.json: starts before "one" ends',
		]);
		expect(pair('2027-12-06', '2028-01-16')).toHaveLength(1);
		expect(pair('2027-12-06', '2028-01-17')).toEqual([]);
		expect(pair('2028-02-01', '2028-03-13')).toHaveLength(1);
		expect(pair('2028-02-01', '2028-03-14')).toEqual([]);
	});

	it('rejects dates that do not exist, and seasons of another length', () => {
		expect(issuesOf(withSeasons(season('one', '2027-02-29')))).toHaveLength(1);
		const short = { weeklies: weeklies.slice(1), track: [] };
		expect(issuesOf(withSeasons(season('one', '2027-01-11', short)))).toHaveLength(2);
	});

	it('rejects unknown seasons, cases and contracts', () => {
		const [, ...others] = weeklies;
		const broken = season('one', '2027-01-11', { caseId: 'ghost', weeklies: ['ghost', ...others] });
		expect(
			issuesOf({
				...withSeasons(broken),
				'items/a.json': { ...item('a'), seasonId: 'ghost' },
				'contracts/daily-1.json': contract('daily-1', { seasonId: 'ghost' }),
				'contracts/daily-8.json': contract('daily-8'),
			}),
		).toEqual([
			'contracts/daily-1.json: unknown season "ghost"',
			'items/a.json: unknown season "ghost"',
			'cases/one-box.json: item "one-item" is from "one", which sells another case',
			'seasons/one.json: unknown case "ghost"',
			'seasons/one.json: unknown contract "ghost"',
		]);
	});

	it('rejects a case for a season that has no price for later runs', () => {
		const cheap = { ...lootCase([{ itemId: 'one-item', weight: 1 }]), id: 'one-box' };
		expect(
			issuesOf({ ...withSeasons(season('one', '2027-01-11')), 'cases/one-box.json': cheap }),
		).toEqual(['cases/one-box.json: needs laterRuns, because a season sells it']);
	});

	it('rejects weekly contracts that are repeated, daily or from another season', () => {
		const list = ['week-1', 'week-1', 'daily-1', 'other', 'week-5', 'week-6'];
		expect(
			issuesOf({
				...withSeasons(
					season('one', '2027-01-11', { weeklies: list }),
					season('two', '2027-02-22'),
				),
				'contracts/other.json': weekly('other', { seasonId: 'two' }),
			}),
		).toEqual([
			'seasons/one.json: weekly contract "week-1" is listed twice',
			'seasons/one.json: "daily-1" is not weekly',
			'seasons/one.json: "other" belongs to another season',
		]);
	});

	it('rejects a normal case, or one of another season, as the case of a season', () => {
		const files = {
			...withSeasons(
				season('one', '2027-01-11', { caseId: 'normal' }),
				season('two', '2027-02-22', { caseId: 'one-box' }),
			),
			'items/always.json': item('always'),
			'cases/normal.json': tourCase('normal', 'always'),
		};
		expect(issuesOf(files)).toEqual([
			'cases/two-box.json: item "two-item" is from "two", which sells another case',
			'cases/normal.json: item "always" isn\'t from "one", which sells this case',
			'cases/one-box.json: item "one-item" isn\'t from "two", which sells this case',
		]);
	});

	it('rejects an item of a season in a normal case', () => {
		const files = {
			...withSeasons(season('one', '2027-01-11')),
			'items/always.json': item('always'),
		};
		const normal = (itemId: string) => ({
			...files,
			'cases/normal.json': tourCase('normal', itemId),
		});
		expect(issuesOf(normal('always'))).toEqual([]);
		expect(issuesOf(normal('one-item'))).toEqual([
			'cases/normal.json: item "one-item" is from "one", which sells another case',
		]);
	});

	it('rejects a choice between items of a rarity that the season lacks', () => {
		const choice = (rarity: string) => ({ kind: 'itemChoice', rarity });
		const track = trackOf(choice('pink'), choice('red'), signatureOf('one'));
		expect(
			issuesOf({
				...withSeasons(season('one', '2027-01-11', { track }), season('two', '2027-02-22')),
				'items/always.json': { ...item('always'), rarity: 'red' },
				'items/other.json': { ...item('other'), rarity: 'red', seasonId: 'two' },
				'items/own.json': { ...item('own'), rarity: 'pink', seasonId: 'one' },
			}),
		).toEqual(['seasons/one.json: offers a choice of red items, but has none']);
	});

	it('rejects cosmetics that are unknown or given twice, and signature looks without every kind', () => {
		const set = signatureOf('one').cosmeticIds;
		const [frame, backdrop, ...rest] = set as [string, string, ...string[]];
		const withTrack = (...rewards: object[]) => ({
			...withSeasons(season('one', '2027-01-11', { track: trackOf(...rewards) })),
			'cosmetics/frame-2.json': cosmetic('frame-2', 'badgeFrame'),
		});
		const single = (cosmeticId: string) => ({ kind: 'cosmetic', cosmeticId });
		const signature = (...cosmeticIds: string[]) => ({ kind: 'signatureLook', cosmeticIds });

		expect(issuesOf(withTrack(single('frame-2'), signature(...set)))).toEqual([]);
		expect(issuesOf(withTrack(single('ghost'), single(frame), signature(...set)))).toEqual([
			'seasons/one.json: gives cosmetic "one-badgeframe" twice',
			'seasons/one.json: unknown cosmetic "ghost"',
		]);
		expect(issuesOf(withTrack(signature(frame, 'frame-2', ...rest)))).toEqual([
			'seasons/one.json: its signature look has no rangeBackdrop',
		]);
		expect(issuesOf(withTrack(signature(frame, backdrop)))).toHaveLength(1);
		expect(issuesOf(withTrack(single(frame)))).toEqual([
			'seasons/one.json: its track has no signature look',
		]);
	});

	it('rejects a cosmetic that another season gives too', () => {
		const track = trackOf({ kind: 'cosmetic', cosmeticId: 'one-hiteffect' }, signatureOf('two'));
		const files = withSeasons(season('one', '2027-01-11'), season('two', '2027-02-22', { track }));
		expect(issuesOf(files)).toEqual([
			'seasons/two.json: "one" already gives cosmetic "one-hiteffect"',
		]);
	});

	it('needs enough contracts that work without aiming and without a season', () => {
		const aiming = { type: 'range', goal: { kind: 'headshots', target: 40 } };
		const tourItem = {
			type: 'loadout',
			goal: { kind: 'cupsWearing', wearing: 'tourItem', target: 1 },
		};
		const count = (change: object) =>
			issuesOf({ ...base, 'contracts/daily-1.json': contract('daily-1', change) });
		const tooFew = [
			'contracts: 6 daily ones always work without aiming and without a season, and the game needs 7',
		];
		expect(count({})).toEqual([]);
		expect(count(aiming)).toEqual(tooFew);
		expect(count(tourItem)).toEqual(tooFew);
		expect(count({ untilBestCircuit: 20 })).toEqual(tooFew);

		const tourCup = weekly('week-1', { goal: { kind: 'tourCups', target: 3 } });
		expect(issuesOf(filesOf('contracts', [...dailies, tourCup]))).toEqual([
			'contracts: no weekly one always works without a season',
		]);
	});

	it('rejects weekly contracts that need aiming or a Tour item, in a season and between them', () => {
		const aiming = { type: 'range', goal: { kind: 'streak', target: 20 } };
		const tourItem = {
			type: 'loadout',
			goal: { kind: 'cupsWearing', wearing: 'tourItem', target: 1 },
		};
		for (const seasonId of [undefined, 'one']) {
			expect(
				issuesOf({
					...withSeasons(season('one', '2027-01-11')),
					'contracts/week-1.json': weekly('week-1', { ...aiming, seasonId }),
					'contracts/week-2.json': weekly('week-2', { ...tourItem, seasonId }),
				}),
			).toEqual([
				"contracts/week-1.json: a weekly one can't need aiming",
				"contracts/week-2.json: a weekly one can't need an item from the Tour",
			]);
		}
	});

	it('says the target of every shipped contract in its text', () => {
		const { contracts } = loadContent();
		expect(contracts.size).toBeGreaterThan(0);
		for (const { description, goal } of contracts.values()) {
			const shown = goal.kind === 'income' ? `${goal.target / 60} minutes` : `${goal.target}`;
			expect(description).toMatch(new RegExp(`\\b${shown}\\b`));
		}
	});

	it('stops dealing shipped training contracts at a best circuit, because the Coach does them', () => {
		const training = [...loadContent().contracts.values()].filter(
			({ goal }) => goal.kind === 'trainingLevel',
		);
		expect(training.length).toBeGreaterThan(0);
		for (const { untilBestCircuit } of training) expect(untilBestCircuit).toBe(20);
	});

	it('rejects a goal that does not fit the type', () => {
		const files = (change: object) => ({
			...base,
			'contracts/extra.json': contract('extra', change),
		});
		expect(issuesOf(files({ goal: { kind: 'headshots', target: 40 } }))).toHaveLength(1);
		expect(issuesOf(files({ goal: { kind: 'cups', target: 0 } }))).toHaveLength(1);
	});
});
