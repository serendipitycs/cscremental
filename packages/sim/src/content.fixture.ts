import { buildContent } from '@cscremental/content';

/** Fixed content, so balance changes to the shipped data don't break these tests. */
export const content = buildContent({
	'items/common.json': {
		id: 'common',
		name: 'Common',
		description: 'Test',
		effects: [{ stat: 'manualIncome', op: 'multiply', value: 3 }],
	},
	'items/rare.json': { id: 'rare', name: 'Rare', description: 'Test', effects: [] },
	'cases/box.json': {
		id: 'box',
		name: 'Box',
		description: 'Test',
		price: '5',
		drops: [
			{ itemId: 'common', weight: 3 },
			{ itemId: 'rare', weight: 1 },
		],
	},
	'upgrades/manual.json': {
		id: 'manual',
		name: 'Manual',
		description: 'Test',
		baseCost: '10',
		costGrowth: 2,
		maxLevel: 2,
		effects: [{ stat: 'manualIncome', op: 'add', value: 1 }],
	},
	'upgrades/passive.json': {
		id: 'passive',
		name: 'Passive',
		description: 'Test',
		baseCost: '1',
		costGrowth: 1.1,
		effects: [{ stat: 'passiveIncome', op: 'add', value: 1 }],
	},
	'tree/root.json': {
		id: 'root',
		name: 'Root',
		description: 'Test',
		cost: '1',
		requires: [],
		effects: [{ stat: 'manualIncome', op: 'multiply', value: 2 }],
	},
});
