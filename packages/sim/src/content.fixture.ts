import { buildContent, RARITIES, ROLES, SLOTS, type ContentFiles } from '@cscremental/content';

const text = (name: string) => ({ name, description: `Test content: ${name}` });

const seats = [
	{ id: 'entry', baseCost: '1.2e4', incomePerLevel: '9.6' },
	{ id: 'support', baseCost: '6.2e4', incomePerLevel: '96' },
	{ id: 'rifler', baseCost: '1.1e6', incomePerLevel: '640' },
	{ id: 'sniper', baseCost: '4.4e6', incomePerLevel: '2.9e3' },
	{ id: 'leader', baseCost: '2.5e7', incomePerLevel: '2e4' },
];
const cups = [
	{ id: 'duo-cup', entryFee: '6.5e4', seconds: 60, needsPlayer: true, rewardCaseId: 'box' },
	{ id: 'trio-cup', entryFee: '9.4e5', seconds: 90, needsPlayer: true },
	{ id: 'squad-cup', entryFee: '2.8e6', seconds: 120, needsPlayer: true },
	{ id: 'city-league', entryFee: '1.4e7', seconds: 150, needsPlayer: true },
	{ id: 'regional', entryFee: '1.6e8', seconds: 180, needsPlayer: false },
	{ id: 'championship', entryFee: '2.1e9', seconds: 240, needsPlayer: false },
];
const nodes = [
	{ id: 'plates', branch: 'range', unlocks: ['plateTargets'] },
	{ id: 'pairs', branch: 'range', unlocks: ['pairTargets'], requires: ['plates'] },
	{ id: 'runners', branch: 'range', unlocks: ['runnerTargets'], requires: ['pairs'] },
	{
		id: 'range-cases',
		branch: 'range',
		requires: ['plates'],
		repeat: { costGrowth: 2, maxLevel: 5 },
		modifiers: [{ stat: 'rangeCases', op: 'add', value: '0.02' }],
	},
	{ id: 'auto-ascend', branch: 'team', unlocks: ['automaticAscending'] },
	{
		id: 'income',
		branch: 'team',
		requires: ['auto-ascend'],
		repeat: { costGrowth: 1.5 },
		modifiers: [{ stat: 'income', op: 'multiply', value: '2' }],
	},
	{
		id: 'cheap-cups',
		branch: 'business',
		modifiers: [{ stat: 'cupFee', op: 'multiply', value: '0.9' }],
	},
	{ id: 'gloves', branch: 'vault', opensSlot: 'gloves' },
	{ id: 'bulk-opening', branch: 'vault', unlocks: ['bulkOpening'], requires: ['gloves'] },
	{ id: 'blade', branch: 'vault', opensSlot: 'blade', requires: ['gloves'] },
	{ id: 'emblem', branch: 'vault', opensSlot: 'emblem', requires: ['blade'] },
];
const milestones = [10, 25, 50, 75, 100, 150, 200].map((level) => ({ level, multiplier: 2 }));
const target = { bodyRadius: 7, headRadius: 3, seconds: 2 };
const SHARE = 0.16;
const DROP_WEIGHTS = { blue: 750, purple: 190, pink: 47, red: 11, gold: 2 };

const files = (
	kind: string,
	entries: readonly { readonly id: string; readonly [field: string]: unknown }[],
): ContentFiles =>
	Object.fromEntries(
		entries.map((entry) => [`${kind}/${entry.id}.json`, { ...text(entry.id), ...entry }]),
	);

const items = SLOTS.flatMap((slot) =>
	RARITIES.map((rarity) => ({ id: `${rarity}-${slot}`, rarity, slot })),
);

/**
 * Fixed content of every kind, so balance changes to the shipped data don't break tests and samples.
 * To test with something else, pass `{ ...contentFiles, 'cups/my-cup.json': { ... } }` to
 * `buildContent` in your own spec. Items are called `<rarity>-<slot>`, such as `gold-blade`.
 */
export const contentFiles: ContentFiles = {
	...files('items', items),
	...files('cases', [
		{
			id: 'box',
			price: '6e4',
			priceGrowth: 2.5,
			laterRuns: { feeShare: 0.0005, priceGrowth: 1.6 },
			opensAfterCupId: 'duo-cup',
			drops: items.map(({ id, rarity }) => ({ itemId: id, weight: DROP_WEIGHTS[rarity] })),
		},
	]),
	...files('aim-upgrades', [
		{
			id: 'hit-pay',
			baseCost: '10',
			costGrowth: 1.46,
			maxLevel: 60,
			modifiers: [{ stat: 'hitPay', op: 'multiply', value: '1.31' }],
		},
		{ id: 'auto-reload', baseCost: '250', costGrowth: 1, maxLevel: 1, unlocks: ['autoReload'] },
		{
			id: 'hold-to-fire',
			baseCost: '1500',
			costGrowth: 1,
			maxLevel: 1,
			requires: ['auto-reload'],
			modifiers: [{ stat: 'fireRate', op: 'multiply', value: '1.5' }],
			unlocks: ['holdToFire'],
		},
		{
			id: 'extra-targets',
			baseCost: '40',
			costGrowth: 2.4,
			maxLevel: 4,
			modifiers: [{ stat: 'extraTargets', op: 'add', value: '1' }],
		},
		{
			id: 'forgiving-hitbox',
			baseCost: '80',
			costGrowth: 2.2,
			maxLevel: 5,
			modifiers: [{ stat: 'headHitbox', op: 'add', value: '0.1' }],
		},
		{
			id: 'bonus-bots',
			baseCost: '8000',
			costGrowth: 4,
			maxLevel: 5,
			modifiers: [{ stat: 'bonusBots', op: 'add', value: '0.05' }],
		},
	]),
	...files(
		'seats',
		seats.map((seat, index) => ({
			...seat,
			order: index + 1,
			costGrowth: 1.15,
			milestones,
			opensAfter:
				index === 0
					? { kind: 'aimUpgrade', aimUpgradeId: 'hold-to-fire' }
					: { kind: 'cup', cupId: cups[index - 1]!.id },
		})),
	),
	...files('squad-jobs', [
		{ id: 'prize-money', job: 'prizeMoney' },
		{ id: 'scouting', job: 'scouting' },
	]),
	...files(
		'cups',
		cups.map((cup, index) => ({
			...cup,
			order: index + 1,
			recruitsNeeded: Math.min(index + 1, 5),
			incomeMultiplier: 1.5,
		})),
	),
	...files('recruits/traits', [
		{ id: 'closer', modifier: { stat: 'cupTime', op: 'multiply', value: '0.95' } },
		{ id: 'motivator', modifier: { stat: 'income', op: 'multiply', value: '1.02' } },
		{ id: 'spotter', modifier: { stat: 'focusGain', op: 'multiply', value: '1.05' } },
	]),
	'recruits/aliases.json': {
		// Six per role: entry has 001 to 006, support 007 to 012, and so on.
		aliases: ROLES.flatMap((role, roleIndex) =>
			Array.from({ length: 6 }, (_, index) => {
				const number = roleIndex * 6 + index + 1;
				return {
					id: `alias-${String(number).padStart(3, '0')}`,
					alias: `Sample_${number}`,
					role,
					tier: (index % 3) + 1,
				};
			}),
		),
	},
	...files('targets', [
		{ id: 'standard', ...target },
		{ id: 'plate', bodyRadius: 12, seconds: 4, share: SHARE, hits: 3 },
		{ id: 'pair', ...target, share: SHARE, windowSeconds: 1, touchWindowSeconds: 1.5 },
		{
			id: 'runner',
			...target,
			seconds: 4,
			share: SHARE,
			focusMultiplier: 2,
			touchSpeed: 0.67,
			touchMargin: 4,
		},
	]),
	...files(
		'tree',
		nodes.map((node) => ({ requires: [], cost: '10', ...node })),
	),
};

export const content = buildContent(contentFiles);
