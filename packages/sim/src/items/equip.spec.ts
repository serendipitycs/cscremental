import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import { nextUint32, seedRng } from '../rng.ts';
import { RARITIES, SEATS, type GameState, type SeatId, type SlotId, type Stars } from '../state.ts';
import { itemPower, seatPower, type ItemCommand } from './index.ts';
import {
	after,
	copies,
	copy,
	equip,
	LEGEND,
	owning,
	recruit,
	slotIds,
	team,
} from './items.fixture.ts';

const run = (state: GameState, command: ItemCommand) => applyCommand(state, content, command);
function mustRun(state: GameState, command: ItemCommand): GameState {
	const result = run(state, command);
	if (!result.ok) throw new Error(result.reason);
	return result.state;
}
const equipBest = (state: GameState, seat: SeatId | null = null) =>
	mustRun(state, { type: 'equipBest', seat });
const refusal = (reason: string) => ({ ok: false, reason });

describe('equipBest', () => {
	it('gives the best copy to the recruit who likes the slot', () => {
		const state = owning(copies(1, 'red-sidearm', [0.4, 0.1, 0.3, 0.2, 0.5, 0.6]));
		const recruits = team(LEGEND, { sniper: 'sidearm' });
		const next = equipBest({ ...state, run: { ...state.run, recruits } });
		expect(next.permanent.loadouts.sniper.sidearm).toEqual({ copyId: 2, pinned: false });
		expect(slotIds(next, 'sidearm')).not.toContain(6);
	});

	it('gives rare copies to the recruits who can use them', () => {
		const state = owning([copy(1, 'gold-sidearm'), copy(2, 'blue-sidearm', { stars: 5 })]);
		const recruits = { ...team(1000), support: recruit(LEGEND) };
		const next = equipBest({ ...state, run: { ...state.run, recruits } });
		expect(next.permanent.loadouts.support.sidearm?.copyId).toBe(1);
		expect(slotIds(next, 'sidearm')).toContain(2);
	});

	it('leaves pinned slots alone', () => {
		const state = owning([copy(1, 'blue-sidearm'), ...copies(2, 'gold-sidearm', [0, 0, 0, 0, 0])]);
		const next = equipBest(equip(state, 'sidearm', [1], true));
		expect(next.permanent.loadouts.entry.sidearm).toEqual({ copyId: 1, pinned: true });
		expect(new Set(slotIds(next, 'sidearm')).size).toBe(5);
	});

	it('takes nothing from other seats when it fills one', () => {
		const state = equip(owning(copies(1, 'gold-sidearm', [0.5, 0, 0.2])), 'sidearm', [1, 2]);
		const next = equipBest(state, 'entry');
		expect(slotIds(next, 'sidearm')).toEqual([3, 2, null, null, null]);
	});

	it('fills closed slots too, so they count as soon as the tree opens them', () => {
		const next = equipBest(owning([copy(1, 'gold-blade')]));
		expect(slotIds(next, 'blade')).toContain(1);
		expect(itemPower(next, content).toNumber()).toBe(1);
	});

	it('changes nothing the second time', () => {
		const pool = [...copies(1, 'pink-sidearm', [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3])];
		const once = equipBest(owning(pool));
		expect(equipBest(once).permanent).toEqual(once.permanent);
	});

	it('finds the strongest way to share copies out', () => {
		let rng = seedRng('share');
		const pick = (count: number) => {
			const roll = nextUint32(rng);
			rng = roll.rng;
			return roll.value % count;
		};
		const total = (state: GameState) =>
			SEATS.reduce((sum, seat) => sum + seatPower(state, content, seat, 'sidearm'), 0);

		/** Tries every way to give each seat a copy or nothing. */
		const strongest = (state: GameState, seat = 0, used: readonly number[] = []): number => {
			if (seat === SEATS.length) return total(equip(state, 'sidearm', used));
			return Math.max(
				...state.permanent.inventory
					.filter(({ id }) => !used.includes(id))
					.map(({ id }) => strongest(state, seat + 1, [...used, id])),
			);
		};

		for (let round = 0; round < 60; round++) {
			const pool = Array.from({ length: 6 }, (_, index) =>
				copy(index + 1, `${RARITIES[pick(5)]!}-sidearm`, {
					stars: (pick(5) + 1) as Stars,
					wear: pick(1e6) / 1e6,
				}),
			);
			const state = owning(pool);
			const recruits = Object.fromEntries(
				SEATS.map((seat) => [
					seat,
					recruit([1000, 1100, 1200, 1350, 1500][pick(5)]!, pick(2) ? 'sidearm' : 'blade'),
				]),
			) as GameState['run']['recruits'];
			const ready = { ...state, run: { ...state.run, recruits } };
			expect(total(equipBest(ready))).toBeCloseTo(strongest(ready), 6);
		}
	});
});

describe('automatic equipping', () => {
	it.each([
		{ type: 'recruitSigned', seat: 'entry' },
		{ type: 'rankReached', seat: 'entry', rank: 'legend' },
	] as const)('follows $type', (event) => {
		const state = equip(owning(copies(1, 'gold-sidearm', [0.9, 0.1])), 'sidearm', [1]);
		const recruits = { ...team(1000), rifler: recruit(LEGEND, 'sidearm') };
		const next = after({ ...state, run: { ...state.run, recruits } }, event).state;
		expect(next.permanent.loadouts.rifler.sidearm?.copyId).toBe(2);
	});
});

describe('equipCopy', () => {
	const base = equip(
		owning([
			...copies(1, 'gold-sidearm', [0.1, 0.2, 0.3]),
			copy(4, 'gold-blade'),
			copy(5, 'ghost'),
		]),
		'sidearm',
		[1, 2],
	);
	const put = (state: GameState, seat: SeatId, copyId: number | null, slot: SlotId = 'sidearm') =>
		run(state, { type: 'equipCopy', seat, slot, copyId });
	const pin = (state: GameState, seat: SeatId, pinned = true) =>
		mustRun(state, { type: 'setSlotPinned', seat, slot: 'sidearm', pinned });

	it('replaces and empties a slot without losing the copy', () => {
		const replaced = mustRun(base, {
			type: 'equipCopy',
			seat: 'entry',
			slot: 'sidearm',
			copyId: 3,
		});
		expect(slotIds(replaced, 'sidearm')).toEqual([3, 2, null, null, null]);
		const emptied = mustRun(base, {
			type: 'equipCopy',
			seat: 'entry',
			slot: 'sidearm',
			copyId: null,
		});
		expect(slotIds(emptied, 'sidearm')).toEqual([null, 2, null, null, null]);
		expect(emptied.permanent.inventory).toEqual(base.permanent.inventory);
	});

	it('trades places with another seat', () => {
		const command = { type: 'equipCopy', slot: 'sidearm', copyId: 2 } as const;
		expect(slotIds(mustRun(base, { ...command, seat: 'entry' }), 'sidearm').slice(0, 2)).toEqual([
			2, 1,
		]);
		expect(slotIds(mustRun(base, { ...command, seat: 'leader' }), 'sidearm')).toEqual([
			1,
			null,
			null,
			null,
			2,
		]);
	});

	it('keeps a pinned slot pinned, and takes nothing from another pinned slot', () => {
		const pinned = pin(base, 'entry');
		expect(put(pinned, 'support', 1)).toEqual(refusal('unavailable'));
		const next = mustRun(pinned, { type: 'equipCopy', seat: 'entry', slot: 'sidearm', copyId: 2 });
		expect(next.permanent.loadouts.entry.sidearm).toEqual({ copyId: 2, pinned: true });
		expect(next.permanent.loadouts.support.sidearm).toEqual({ copyId: 1, pinned: false });
	});

	it('refuses what does not fit', () => {
		expect(put(base, 'entry', 99)).toEqual(refusal('unknown-id'));
		expect(put(base, 'entry', 5)).toEqual(refusal('unknown-id'));
		expect(put(base, 'entry', 4)).toEqual(refusal('unavailable'));
		expect(put(base, 'entry', 4, 'blade')).toEqual(refusal('locked'));
	});

	it('pins only a filled, open slot', () => {
		const command = { type: 'setSlotPinned', seat: 'leader', pinned: true } as const;
		expect(run(base, { ...command, slot: 'sidearm' })).toEqual(refusal('unavailable'));
		expect(run(base, { ...command, slot: 'blade' })).toEqual(refusal('locked'));
		expect(pin(pin(base, 'entry'), 'entry', false).permanent).toEqual(base.permanent);
	});
});
