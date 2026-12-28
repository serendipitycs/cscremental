import { expect, it, vi } from 'vitest';
import { content } from '../content.fixture.ts';
import type * as Items from '../items/index.ts';
import { samples } from '../samples.fixture.ts';
import { SEATS, type GameState, type OwnedCopy, type SeatId, type SlotId } from '../state.ts';
import { coachPick } from './index.ts';

// Keeps the picks apart from the numbers in `items/`.
vi.mock('../items/index.ts', async (load) => ({
	...(await load<typeof Items>()),
	copyPower: (copy: OwnedCopy) => 2 ** copy.stars,
}));

/** `stars` holds the stars of the sidearm and primary of each seat, or 0 for an empty slot. */
function pick(
	favourites: readonly SlotId[],
	stars: Partial<Record<SeatId, readonly [number, number]>>,
): number | null {
	const { newTeam } = samples;
	const inventory: OwnedCopy[] = [];
	const equip = (slot: SlotId, count: number) => {
		if (count === 0) return null;
		const copyId = inventory.length + 1;
		inventory.push({
			...newTeam.permanent.inventory[0]!,
			id: copyId,
			itemId: `blue-${slot}`,
			stars: count as OwnedCopy['stars'],
		});
		return { copyId, pinned: false };
	};
	const loadouts = Object.fromEntries(
		SEATS.map((seat) => {
			const [sidearm, primary] = stars[seat] ?? [0, 0];
			const loadout = { sidearm: equip('sidearm', sidearm), primary: equip('primary', primary) };
			return [seat, { ...samples.start.permanent.loadouts[seat], ...loadout }];
		}),
	) as GameState['permanent']['loadouts'];
	const entry = favourites.map((favouriteSlot, index) => ({
		...newTeam.run.offers.entry[index]!,
		favouriteSlot,
	}));
	const state: GameState = {
		...newTeam,
		run: { ...newTeam.run, offers: { ...newTeam.run.offers, entry } },
		permanent: { ...newTeam.permanent, treeLevels: {}, inventory, loadouts },
	};
	return coachPick(state, content, 'entry');
}

it('picks nobody without offers', () => {
	expect(pick([], {})).toBeNull();
});

it('prefers a slot with an item over an empty or closed one', () => {
	expect(pick(['gloves', 'sidearm', 'primary'], { entry: [0, 1] })).toBe(2);
});

it('prefers the item that carries most of its slot', () => {
	const others = { support: [5, 1], rifler: [5, 1], sniper: [5, 1], leader: [5, 1] } as const;
	expect(pick(['sidearm', 'primary', 'blade'], { entry: [5, 4], ...others })).toBe(1);
});

it('takes the first offer when nothing sets them apart', () => {
	expect(pick(['gloves', 'blade', 'emblem'], { entry: [3, 3] })).toBe(0);
});
