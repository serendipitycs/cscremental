import { sampleContent as content, samples } from '@cscremental/sim/samples';
import {
	openSlots,
	RARITIES,
	type OwnedCopy,
	type PermanentState,
	type Stars,
} from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { buildCollection, slotChoices, viewStacks, type View } from './collection.ts';

const { permanent } = samples.lateGame;
const slots = openSlots(samples.lateGame, content);
const collection = buildCollection(permanent, content, slots);
const everything: View = { slot: 'all', rarity: 'all', show: 'all', sort: 'rarity' };
const keys = (view: Partial<View>) =>
	viewStacks(collection.stacks, { ...everything, ...view }, ({ stars }) => stars).map(
		({ key }) => key,
	);

describe('buildCollection', () => {
	it('puts copies of the same item and stars in one stack', () => {
		const stack = collection.stacks.find(({ key }) => key === 'blue-sidearm/1');
		expect(stack).toMatchObject({
			worn: 0,
			slotLocked: 0,
			locked: 0,
			combines: 1,
			best: { wear: 0.0123 },
		});
		expect(stack?.copies).toHaveLength(3);
	});

	it('knows which seat uses a copy', () => {
		const { copyId } = permanent.loadouts.sniper.blade!;
		expect(collection.places.get(copyId)).toEqual({ seat: 'sniper', slot: 'blade' });
		expect(collection.worn.get(copyId)?.id).toBe(copyId);
	});

	it('marks copies in locked slots apart from those that multiply income', () => {
		const { copyId } = permanent.loadouts.entry.emblem!;
		const stack = collection.stacks.find(({ copies }) => copies.some(({ id }) => id === copyId));
		expect(stack?.worn).toBeGreaterThan(0);
		expect(stack?.slotLocked).toBe(stack?.worn);

		const sidearmId = permanent.loadouts.entry.sidearm!.copyId;
		const sidearm = collection.stacks.find(({ copies }) =>
			copies.some(({ id }) => id === sidearmId),
		);
		expect(sidearm?.worn).toBeGreaterThan(0);
		expect(sidearm?.slotLocked).toBe(0);
	});

	it('skips items that content no longer has', () => {
		const [copy] = permanent.inventory;
		const inventory = [{ ...copy!, itemId: 'removed' }];
		expect(buildCollection({ ...permanent, inventory }, content, slots).stacks).toEqual([]);
	});

	it('keeps thousands of copies in at most five stacks per item', () => {
		const items = [...content.items.keys()];
		const inventory = Array.from({ length: 10_000 }, (_, id): OwnedCopy => ({
			...permanent.inventory[0]!,
			id,
			itemId: items[id % items.length]!,
			stars: ((id % 5) + 1) as Stars,
		}));
		const large: PermanentState = { ...permanent, inventory };
		expect(buildCollection(large, content, slots).stacks.length).toBeLessThanOrEqual(
			items.length * 5,
		);
	});
});

describe('viewStacks', () => {
	it('starts with the rarest items', () => {
		const rarities = keys({}).map((key) => RARITIES.findIndex((rarity) => key.startsWith(rarity)));
		expect(rarities[0]).toBe(RARITIES.indexOf('gold'));
		expect(rarities).toEqual(rarities.toSorted((a, b) => b - a));
	});

	it('filters by slot, rarity and what can be done', () => {
		expect(keys({ slot: 'gloves' }).every((key) => key.includes('gloves'))).toBe(true);
		expect(keys({ rarity: 'pink' }).every((key) => key.startsWith('pink'))).toBe(true);
		expect(keys({ show: 'combinable' })).toEqual(['blue-sidearm/1']);
		expect(keys({ show: 'locked' })).toEqual(['pink-emblem/1']);
		expect(keys({ show: 'loose' })).toEqual(['pink-emblem/1', 'purple-gloves/2', 'blue-sidearm/1']);
	});

	it('sorts by wear and by number of copies', () => {
		expect(keys({ sort: 'wear' })[0]).toBe('blue-sidearm/1');
		expect(keys({ sort: 'count' }).slice(0, 2)).toEqual(['blue-sidearm/1', 'purple-gloves/2']);
	});
});

describe('slotChoices', () => {
	it('offers the best copy of each loose stack and those of other seats, strongest first', () => {
		const place = { seat: 'entry', slot: 'sidearm' } as const;
		const choices = slotChoices(collection, place, ({ stars, wear }) => stars - wear);
		expect(choices.map(({ usedBy }) => usedBy)).toEqual([
			'leader',
			'sniper',
			'rifler',
			'support',
			null,
		]);
		expect(choices.at(-1)).toMatchObject({ count: 3, copy: { wear: 0.0123 } });
	});

	it('marks a copy that another seat has pinned', () => {
		const { support } = permanent.loadouts;
		const sidearm = { copyId: support.sidearm!.copyId, pinned: true };
		const loadouts = { ...permanent.loadouts, support: { ...support, sidearm } };
		const place = { seat: 'entry', slot: 'sidearm' } as const;
		const choices = slotChoices(
			buildCollection({ ...permanent, loadouts }, content, slots),
			place,
			() => 1,
		);
		expect(choices.filter(({ isPinned }) => isPinned).map(({ usedBy }) => usedBy)).toEqual([
			'support',
		]);
	});
});
