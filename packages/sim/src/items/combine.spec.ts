import { buildContent } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content, contentFiles } from '../content.fixture.ts';
import type { GameState, OwnedCopy } from '../state.ts';
import { spareItems, type ItemCommand } from './index.ts';
import {
	after,
	CASES_OPENED,
	copies,
	copy,
	equip,
	owning,
	slotIds,
	team,
} from './items.fixture.ts';

const run = (state: GameState, command: ItemCommand) => applyCommand(state, content, command);
const refusal = (reason: string) => ({ ok: false, reason });
const find = (state: GameState, id: number) =>
	state.permanent.inventory.find((owned) => owned.id === id);
const GOLDS = copies(101, 'gold-sidearm', [0, 0, 0, 0, 0]);
/** Five golds hold the seats, so every other sidearm is loose. */
const withGolds = (inventory: readonly OwnedCopy[], permanent = {}) =>
	equip(owning([...GOLDS, ...inventory], permanent), 'sidearm', [101, 102, 103, 104, 105]);

describe('combineCopies', () => {
	const combine = (state: GameState, ...copyIds: [number, number, number]) =>
		run(state, { type: 'combineCopies', copyIds });

	it('adds a star to the first copy, with the best wear, and uses up the other two', () => {
		const state = owning(copies(1, 'pink-sidearm', [0.5, 0.0731, 0.9]));
		const result = combine(state, 1, 2, 3);
		const upgraded = copy(1, 'pink-sidearm', { stars: 2, wear: 0.0731 });
		expect(result).toMatchObject({ ok: true, events: [{ type: 'copyUpgraded', copy: upgraded }] });
		expect(result.ok && result.state.permanent.inventory).toEqual([upgraded]);
	});

	it('upgrades an equipped copy where it is', () => {
		const state = equip(owning(copies(1, 'pink-sidearm', [0.5, 0.1, 0.9])), 'sidearm', [1], true);
		const result = combine(state, 1, 2, 3);
		expect(result.ok && result.state.permanent.loadouts.entry.sidearm).toEqual({
			copyId: 1,
			pinned: true,
		});
	});

	it('moves no other copy, so a player can combine a whole stack in a row', () => {
		const state = owning(copies(1, 'pink-sidearm', [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]));
		const first = combine(state, 1, 5, 6);
		const second = first.ok ? combine(first.state, 2, 3, 4) : first;
		expect(second.ok && second.state.permanent.inventory.map(({ stars }) => stars)).toEqual([2, 2]);
		expect(second.ok && second.state.permanent.loadouts).toEqual(state.permanent.loadouts);
	});

	it('never uses up an equipped copy', () => {
		const state = equip(owning(copies(1, 'pink-sidearm', [0.5, 0.1, 0.9])), 'sidearm', [1]);
		expect(combine(state, 2, 1, 3)).toEqual(refusal('unavailable'));
		expect(combine(state, 2, 3, 1)).toEqual(refusal('unavailable'));
	});

	it.each([0, 1, 2])('refuses when copy %i of the three is locked', (locked) => {
		const three = copies(1, 'pink-sidearm', [0.5, 0.1, 0.9]);
		const state = owning(three.map((owned, i) => ({ ...owned, locked: i === locked })));
		expect(combine(state, 1, 2, 3)).toEqual(refusal('locked'));
	});

	it('refuses the same copy twice, different copies, 5 stars and removed items', () => {
		const state = owning([
			...copies(1, 'pink-sidearm', [0.5, 0.1]),
			copy(3, 'pink-sidearm', { stars: 2 }),
			copy(4, 'pink-blade'),
			...copies(5, 'pink-sidearm', [0.5, 0.1, 0.9], 5),
			...copies(8, 'ghost', [0.5, 0.1, 0.9]),
		]);
		expect(combine(state, 1, 1, 2)).toEqual(refusal('unavailable'));
		expect(combine(state, 1, 2, 2)).toEqual(refusal('unavailable'));
		expect(combine(state, 1, 2, 3)).toEqual(refusal('unavailable'));
		expect(combine(state, 1, 2, 4)).toEqual(refusal('unavailable'));
		expect(combine(state, 1, 2, 99)).toEqual(refusal('unknown-id'));
		expect(combine(state, 5, 6, 7)).toEqual(refusal('max-level'));
		expect(combine(state, 8, 9, 10)).toEqual(refusal('unknown-id'));
	});
});

describe('automatic combining', () => {
	it('fills all five seats before it combines anything', () => {
		const five = after(owning(copies(1, 'pink-sidearm', [0.1, 0.2, 0.3, 0.4, 0.5])), CASES_OPENED);
		expect(five.state.permanent.inventory).toHaveLength(5);
		const seven = after(
			owning(copies(1, 'pink-sidearm', [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7])),
			CASES_OPENED,
		);
		expect(seven.state.permanent.inventory.map(({ stars }) => stars)).toEqual([2, 1, 1, 1, 1]);
		expect(slotIds(seven.state, 'sidearm')).not.toContain(null);
	});

	it('moves the best wear up and spends the worst copies', () => {
		const loose = copies(1, 'red-sidearm', [0.8, 0.02, 0.5, 0.9]);
		const next = after(withGolds(loose), CASES_OPENED).state;
		expect(find(next, 2)).toEqual(copy(2, 'red-sidearm', { stars: 2, wear: 0.02 }));
		expect(find(next, 3)).toEqual(loose[2]);
		expect(next.permanent.inventory).toHaveLength(GOLDS.length + 2);
	});

	it('gives a better loose wear to a pinned copy, which stays in its slot', () => {
		const state = equip(
			owning([...GOLDS, ...copies(1, 'blue-sidearm', [0.6, 0.1, 0.9])]),
			'sidearm',
			[1],
			true,
		);
		const next = after(state, CASES_OPENED).state;
		expect(find(next, 1)).toEqual(copy(1, 'blue-sidearm', { stars: 2, wear: 0.1 }));
		expect(next.permanent.loadouts.entry.sidearm).toEqual({ copyId: 1, pinned: true });
	});

	it('never touches a locked copy', () => {
		const loose = copies(1, 'red-sidearm', [0.1, 0.2, 0.3]);
		const locked = loose.map((owned, index) => ({ ...owned, locked: index === 1 }));
		const next = after(withGolds(locked), CASES_OPENED).state;
		expect(next.permanent.inventory).toEqual([...GOLDS, ...locked]);
	});

	it('keeps golds that Rookies cannot use yet, because they want them as Legends', () => {
		const state = owning([
			...copies(1, 'blue-sidearm', [0, 0, 0, 0, 0], 5),
			...copies(11, 'gold-sidearm', [0.1, 0.2, 0.3]),
		]);
		const next = after({ ...state, run: { ...state.run, recruits: team(1000) } }, CASES_OPENED);
		expect(slotIds(next.state, 'sidearm').toSorted()).toEqual([1, 2, 3, 4, 5]);
		expect(next.state.permanent.inventory).toEqual(state.permanent.inventory);
	});

	it('leaves copies alone when content no longer has the item', () => {
		const ghosts = copies(1, 'ghost', [0.1, 0.2, 0.3, 0.4]);
		const next = after(withGolds(ghosts), CASES_OPENED).state;
		expect(next.permanent.inventory).toEqual([...GOLDS, ...ghosts]);
	});
});

describe('spare copies', () => {
	const NONE = { count: 0, bestWear: 1 };
	const spares = (blue: { count: number; bestWear: number }) => ({
		spares: { blue, purple: NONE, pink: NONE, red: NONE, gold: NONE },
	});

	it('collects copies that would be useless even at 5 stars, counted as 1-star copies', () => {
		const loose = [
			copy(1, 'blue-sidearm', { wear: 0.3 }),
			copy(2, 'blue-sidearm', { stars: 3, wear: 0.2 }),
			copy(3, 'blue-primary'),
		];
		const next = after(withGolds(loose), CASES_OPENED).state;
		expect(next.permanent.spares.blue).toEqual({ count: 10, bestWear: 0.2 });
		// The primary slot still has empty seats.
		expect(find(next, 3)).toEqual(loose[2]);
	});

	it('keeps every copy while a seat is empty or could still use it', () => {
		const four = [...GOLDS.slice(1), copy(1, 'blue-sidearm')];
		expect(after(owning(four), CASES_OPENED).state.permanent.inventory).toEqual(four);
		// At 5 stars a blue is as strong as a 1-star pink, and stronger than a 2-star purple.
		const kept = (holders: readonly OwnedCopy[]) =>
			find(after(owning([...holders, copy(1, 'blue-sidearm')]), CASES_OPENED).state, 1);
		expect(kept(copies(101, 'purple-sidearm', [0, 0, 0, 0, 0], 2))).toBeDefined();
		expect(kept(copies(101, 'pink-sidearm', [1, 1, 1, 1, 1]))).toBeUndefined();
	});

	it('never collects locked or equipped copies, golds, or what could raise a pinned one', () => {
		const loose = [
			copy(1, 'blue-sidearm', { locked: true }),
			copy(2, 'purple-sidearm'),
			copy(3, 'purple-sidearm'),
			copy(4, 'gold-sidearm', { wear: 1 }),
		];
		const best = copies(101, 'gold-sidearm', [0, 0, 0, 0, 0], 5);
		const state = equip(owning([...best, ...loose]), 'sidearm', [2], true);
		const next = after(state, CASES_OPENED).state;
		expect(next.permanent.inventory).toEqual(state.permanent.inventory);
	});

	it('waits for the player at 30, then the Coach takes one for the weakest slot', () => {
		const waiting = after(
			withGolds([copy(1, 'blue-sidearm')], spares({ count: 29, bestWear: 0.03 })),
			CASES_OPENED,
		);
		expect(waiting.state.permanent.spares.blue).toEqual({ count: 30, bestWear: 0.03 });
		expect(waiting.events).toEqual([]);

		const more = after(
			withGolds([copy(1, 'blue-sidearm', { wear: 0.4 })], spares({ count: 30, bestWear: 0.03 })),
			CASES_OPENED,
		);
		const bought = copy(106, 'purple-primary', { wear: 0.03, origin: { kind: 'spares' } });
		expect(more.events).toEqual([{ type: 'sparesExchanged', rarity: 'blue', copy: bought }]);
		expect(find(more.state, 106)).toEqual(bought);
		expect(slotIds(more.state, 'primary')).toContain(106);
		expect(more.state.permanent.spares.blue).toEqual({ count: 1, bestWear: 0.4 });
	});

	it('gives the item that the player chooses', () => {
		const state = owning([], spares({ count: 33, bestWear: 0.03 }));
		const result = run(state, { type: 'exchangeSpares', rarity: 'blue', itemId: 'purple-blade' });
		expect(result).toMatchObject({ ok: true, events: [{ type: 'sparesExchanged' }] });
		expect(result.ok && result.state.permanent).toMatchObject({
			inventory: [{ id: 1, itemId: 'purple-blade', stars: 1, wear: 0.03 }],
			nextCopyId: 2,
			spares: { blue: { count: 3, bestWear: 1 } },
		});
	});

	it('refuses too few copies and items of another rarity or a season', () => {
		const exchange = (count: number, itemId: string, rarity: 'blue' | 'gold' = 'blue') =>
			run(owning([], spares({ count, bestWear: 0 })), { type: 'exchangeSpares', rarity, itemId });
		expect(exchange(29, 'purple-blade')).toEqual(refusal('too-expensive'));
		expect(exchange(30, 'pink-blade')).toEqual(refusal('unavailable'));
		expect(exchange(30, 'gold-blade', 'gold')).toEqual(refusal('unavailable'));
		expect(exchange(30, 'ghost')).toEqual(refusal('unknown-id'));

		const id = 'harbor-blade';
		const seasonal = buildContent({
			...contentFiles,
			[`items/${id}.json`]: {
				id,
				name: id,
				description: id,
				rarity: 'purple',
				slot: 'blade',
				seasonId: 'harbor',
			},
		});
		expect(spareItems(seasonal, 'blue')).not.toContain(id);
		expect(spareItems(seasonal, 'blue')).toHaveLength(5);
	});
});
