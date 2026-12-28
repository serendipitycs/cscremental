import { buildContent } from '@cscremental/content';
import { describe, expect, it } from 'vitest';
import { content, contentFiles } from '../content.fixture.ts';
import { RARITIES, SEATS, SLOTS, type GameState, type Stars } from '../state.ts';
import {
	copyPower,
	copyPowerInSeat,
	itemModifiers,
	itemPower,
	seatPower,
	slotPower,
} from './index.ts';
import { copies, copy, equip, LEGEND, owning, recruit, team } from './items.fixture.ts';

const ALL_SLOTS = { treeLevels: { gloves: 1, blade: 1, emblem: 1 } };
const power = (rarity: string, stars: Stars, wear = 1) =>
	copyPower(copy(1, `${rarity}-blade`, { stars, wear }), content);

describe('copyPower', () => {
	it('matches the table in the design', () => {
		const table = RARITIES.map((rarity) => ([1, 3, 5] as const).map((s) => power(rarity, s)));
		expect(table).toEqual([
			[1.25, 2, 5],
			[2, 5, 17],
			[5, 17, 65],
			[17, 65, 257],
			[65, 257, 1025],
		]);
	});

	it('adds up to 10% for wear, which never beats a star or a rarity', () => {
		expect(power('blue', 1, 0)).toBeCloseTo(1.25 * 1.1);
		expect(power('blue', 1, 0.5)).toBeCloseTo(1.25 * 1.05);
		RARITIES.forEach((rarity, index) => {
			for (const stars of [1, 2, 3, 4] as const) {
				expect(power(rarity, stars, 0)).toBeLessThan(power(rarity, (stars + 1) as Stars, 1));
			}
			const next = RARITIES[index + 1];
			for (const stars of [1, 2, 3, 4, 5] as const) {
				if (next) expect(power(rarity, stars, 0)).toBeLessThan(power(next, stars, 1));
			}
		});
	});

	it('counts a rarity that is still locked as the best one the recruit can use', () => {
		const gold = copy(1, 'gold-blade', { stars: 3, wear: 0.2 });
		const purple = copy(2, 'purple-blade', { stars: 3, wear: 0.2 });
		expect(copyPower(gold, content, 'purple')).toBe(copyPower(purple, content));
		expect(copyPower(purple, content, 'red')).toBe(copyPower(purple, content));
	});

	it('ignores an item that content no longer has', () => {
		expect(copyPower(copy(1, 'ghost', { stars: 5 }), content)).toBe(1);
	});
});

describe('item power', () => {
	it('reaches the upper limit in the design', () => {
		let state = owning(
			SLOTS.flatMap((slot, i) => copies(i * 5 + 1, `gold-${slot}`, [0, 0, 0, 0, 0], 5)),
			ALL_SLOTS,
		);
		SLOTS.forEach((slot, i) => {
			state = equip(
				state,
				slot,
				[1, 2, 3, 4, 5].map((id) => i * 5 + id),
			);
		});
		// Recruits' favourite slots come on top.
		state = { ...state, run: { ...state.run, recruits: team(LEGEND, {}) } };
		const plain = SLOTS.filter((slot) => slot !== 'emblem').reduce(
			(product, slot) => product * slotPower(state, content, slot),
			slotPower(state, content, 'emblem') / 1.2,
		);
		expect(plain / 1.8e15).toBeCloseTo(1, 1);
		expect(itemPower(state, content).toNumber() / (plain * 1.2)).toBeCloseTo(1);
	});

	it('averages the seats in a slot, multiplies the slots and skips closed ones', () => {
		let state = owning([
			copy(1, 'pink-sidearm', { wear: 1 }),
			copy(2, 'purple-primary', { wear: 1 }),
			copy(3, 'gold-gloves', { wear: 1 }),
		]);
		state = equip(equip(equip(state, 'sidearm', [1]), 'primary', [2]), 'gloves', [3]);
		expect(slotPower(state, content, 'sidearm')).toBeCloseTo((5 + 4) / 5);
		expect(itemPower(state, content).toNumber()).toBeCloseTo((9 / 5) * (6 / 5));
		const open = { ...state, permanent: { ...state.permanent, treeLevels: { gloves: 1 } } };
		expect(itemPower(open, content).toNumber()).toBeCloseTo((9 / 5) * (6 / 5) * (69 / 5));
	});

	it('uses the rank and favourite slot of the recruit in the seat', () => {
		const base = equip(owning([copy(1, 'gold-sidearm', { wear: 1 })]), 'sidearm', [1]);
		const withEntry = (caliber: number, likes: 'sidearm' | 'blade') => ({
			...base,
			run: { ...base.run, recruits: { ...team(), entry: recruit(caliber, likes) } },
		});
		expect(seatPower(withEntry(1000, 'blade'), content, 'entry', 'sidearm')).toBe(1.25);
		expect(seatPower(withEntry(1100, 'blade'), content, 'entry', 'sidearm')).toBe(2);
		expect(seatPower(withEntry(1500, 'sidearm'), content, 'entry', 'sidearm')).toBeCloseTo(78);
		// The same for a copy that isn't equipped, such as in a list to choose from.
		const loose = copy(2, 'gold-sidearm', { wear: 1 });
		expect(copyPowerInSeat(withEntry(1500, 'sidearm'), content, loose, 'entry')).toBeCloseTo(78);
	});

	it('counts nothing for a seat without anyone, and the team rank for a player without a recruit', () => {
		const base = equip(owning([copy(1, 'gold-sidearm', { wear: 1 })]), 'sidearm', [1]);
		const alone = (isIn: boolean, caliber = LEGEND): GameState => ({
			...base,
			run: {
				...base.run,
				recruits: { ...team(caliber), entry: null },
				player: { seat: 'entry', isIn },
			},
		});
		expect(seatPower(alone(false), content, 'entry', 'sidearm')).toBe(1);
		expect(seatPower(alone(true), content, 'entry', 'sidearm')).toBe(65);
		expect(seatPower(alone(true, 1100), content, 'entry', 'sidearm')).toBe(2);
	});

	it('stays the same when the player subs in', () => {
		const base = equip(owning(copies(1, 'red-sidearm', [0.1, 0.2, 0.3])), 'sidearm', [1, 2, 3]);
		for (const seat of SEATS) {
			const at = (isIn: boolean) =>
				itemPower({ ...base, run: { ...base.run, player: { seat, isIn } } }, content).toNumber();
			expect(at(true)).toBe(at(false));
		}
	});
});

describe('itemModifiers', () => {
	const effect = (id: string, stat: string, op: string, value: string) => ({
		[`items/${id}.json`]: {
			id,
			name: id,
			description: id,
			rarity: 'blue',
			slot: 'sidearm',
			sideEffect: { stat, op, value },
		},
	});
	const withEffects = buildContent({
		...contentFiles,
		...effect('quick', 'cupTime', 'multiply', '0.95'),
		...effect('night', 'awayHours', 'add', '1'),
	});
	const summary = (state: GameState) =>
		itemModifiers(state, withEffects).map(({ stat, op, value }) => [stat, op, value.toNumber()]);

	it('averages each kind of effect over the five seats', () => {
		const state = owning([copy(1, 'quick'), copy(2, 'quick', { stars: 5 }), copy(3, 'night')]);
		expect(summary(equip(state, 'sidearm', [1, 2, 3]))).toEqual([
			['cupTime', 'multiply', expect.closeTo(0.98)],
			['awayHours', 'add', expect.closeTo(0.2)],
		]);
	});

	it('gives the full effect once all five seats have it, and none without a team', () => {
		const state = equip(owning(copies(1, 'quick', [0, 0, 0, 0, 0])), 'sidearm', [1, 2, 3, 4, 5]);
		expect(summary(state)).toEqual([['cupTime', 'multiply', expect.closeTo(0.95)]]);
		const { recruits } = owning([]).run;
		const nobody = Object.fromEntries(Object.keys(recruits).map((seat) => [seat, null]));
		const empty = {
			...state,
			run: { ...state.run, recruits: nobody, player: { seat: 'entry', isIn: false } },
		} as GameState;
		expect(summary(empty)).toEqual([]);
	});
});
