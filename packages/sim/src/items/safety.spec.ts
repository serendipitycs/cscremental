import { describe, expect, it } from 'vitest';
import { applyCommand } from '../commands.ts';
import { content } from '../content.fixture.ts';
import type { GameEvent } from '../events.ts';
import { nextUint32, rollWeighted, seedRng } from '../rng.ts';
import {
	addCopy,
	RARITIES,
	SEATS,
	SLOTS,
	type GameState,
	type OwnedCopy,
	type SeatId,
} from '../state.ts';
import { copyPower, itemPower, spareItems, type ItemCommand } from './index.ts';
import { after, CASES_OPENED, copy, owning, recruit } from './items.fixture.ts';

const byId = ({ permanent }: GameState) => new Map(permanent.inventory.map((c) => [c.id, c]));
const equipped = ({ permanent }: GameState) =>
	SEATS.flatMap((seat) =>
		SLOTS.flatMap((slot) => {
			const held = permanent.loadouts[seat][slot];
			return held ? [{ seat, slot, ...held }] : [];
		}),
	);
/** A copy is worth all the 1-star copies that went into it. */
const worth = (copies: readonly OwnedCopy[]) =>
	copies.reduce((sum, { stars }) => sum + 3 ** (stars - 1), 0);
const rarityOf = ({ itemId }: OwnedCopy) => content.items.get(itemId)?.rarity;

/** Everything that must hold after any step, whatever it was. */
function checkStep(
	before: GameState,
	next: GameState,
	events: readonly GameEvent[],
	dropped: readonly OwnedCopy[],
	command?: ItemCommand,
) {
	const old = byId(before);
	const owned = byId(next);
	expect(owned.size, 'copy ids are unique').toBe(next.permanent.inventory.length);
	expect(Math.max(0, ...owned.keys())).toBeLessThan(next.permanent.nextCopyId);

	for (const locked of before.permanent.inventory.filter((c) => c.locked)) {
		const changed = command?.type === 'setCopyLocked' && command.copyId === locked.id;
		expect(owned.get(locked.id), 'a locked copy never changes').toEqual(
			changed ? { ...locked, locked: command.locked } : locked,
		);
	}
	// The Coach may put a better copy in a slot that isn't pinned. Only then is the old one loose.
	for (const { copyId, pinned } of equipped(before)) {
		const now = owned.get(copyId);
		if (!now && !pinned && !command) continue;
		expect(now, 'an equipped copy is never used up').toBeDefined();
		expect(now!.stars).toBeGreaterThanOrEqual(old.get(copyId)!.stars);
		expect(now!.wear).toBeLessThanOrEqual(old.get(copyId)!.wear);
	}

	const slots = equipped(next);
	expect(new Set(slots.map(({ copyId }) => copyId)).size, 'nothing is equipped twice').toBe(
		slots.length,
	);
	for (const { slot, copyId } of slots) {
		expect(content.items.get(owned.get(copyId)!.itemId)?.slot).toBe(slot);
	}
	if (command?.type !== 'equipCopy' && command?.type !== 'setSlotPinned') {
		const pins = (state: GameState) => equipped(state).filter(({ pinned }) => pinned);
		expect(pins(next), 'only the player changes pinned slots').toEqual(pins(before));
	}

	// Every copy is still there, went into a star, became a spare or paid for another item.
	const exchanges = events.filter((event) => event.type === 'sparesExchanged');
	RARITIES.forEach((rarity, index) => {
		const total = ({ permanent }: GameState) =>
			worth(permanent.inventory.filter((c) => rarityOf(c) === rarity)) +
			permanent.spares[rarity].count;
		const paid = exchanges.filter((event) => event.rarity === rarity).length * 30;
		const bought = exchanges.filter((event) => event.rarity === RARITIES[index - 1]).length;
		const added = dropped.filter((c) => rarityOf(c) === rarity).length;
		expect(total(next), `every ${rarity} copy is accounted for`).toBe(
			total(before) + added + bought - paid,
		);
	});
	for (const { count, laterWears } of Object.values(next.permanent.spares)) {
		expect(laterWears, 'every group of 30 has a wear').toHaveLength(
			Math.max(0, Math.ceil(count / 30) - 1),
		);
	}
	const ghosts = (state: GameState) =>
		state.permanent.inventory.filter((c) => !rarityOf(c)).map(({ id, stars }) => ({ id, stars }));
	expect(ghosts(next)).toEqual(ghosts(before));

	// By hand, a player may combine copies that another seat could have used.
	if (command?.type === 'combineCopies') return;
	for (const slot of SLOTS) {
		expect(bestFive(next, slot), 'a full team never gets weaker').toBeGreaterThanOrEqual(
			bestFive(before, slot) * (1 - 1e-12),
		);
	}
}

function checkSettled(state: GameState) {
	const again = after(state, CASES_OPENED);
	expect(again.events, 'nothing is left to combine').toEqual([]);
	expect(again.state.permanent, 'nothing is left to equip or spare').toEqual(state.permanent);
}

const bestFive = ({ permanent }: GameState, slot: string) =>
	permanent.inventory
		.filter(({ itemId }) => content.items.get(itemId)?.slot === slot)
		.map((c) => copyPower(c, content))
		.sort((a, b) => b - a)
		.slice(0, 5)
		.reduce((sum, power) => sum + power, 0);

/** Plays at random, with far more locks, pins and mistakes than a real player. */
function play(seed: string, steps: number, exchangesSpares: boolean) {
	let rng = seedRng(seed);
	const pick = (count: number) => {
		const roll = nextUint32(rng);
		rng = roll.rng;
		return roll.value % count;
	};
	const any = <T>(list: readonly T[]): T => list[pick(list.length)]!;
	const done = new Map<string, number>();
	const count = (what: string) => done.set(what, (done.get(what) ?? 0) + 1);
	const waiting = () =>
		RARITIES.slice(0, -1).reduce(
			(sum, rarity) => sum + Math.floor(state.permanent.spares[rarity].count / 30),
			0,
		);

	let state = owning([copy(1, 'ghost'), copy(2, 'ghost'), copy(3, 'ghost')]);
	const drops = content.cases.get('box')!.drops;

	const randomCommand = (): ItemCommand => {
		const { inventory } = state.permanent;
		const seat = any(SEATS);
		const slot = any(SLOTS);
		// Now and then an id that nobody owns.
		const id = () => (pick(20) === 0 ? 999_999 : any(inventory).id);
		const fitting = inventory.filter(({ itemId }) => content.items.get(itemId)?.slot === slot);
		switch (pick(exchangesSpares ? 9 : 7)) {
			case 0:
				return { type: 'combineCopies', copyIds: [id(), id(), id()] };
			case 1: {
				const first = any(inventory);
				const same = inventory.filter((c) => c.itemId === first.itemId && c.stars === first.stars);
				return { type: 'combineCopies', copyIds: [first.id, any(same).id, any(same).id] };
			}
			case 2:
				return { type: 'setCopyLocked', copyId: id(), locked: pick(3) === 0 };
			case 3:
				return { type: 'equipCopy', seat, slot, copyId: fitting.length ? any(fitting).id : id() };
			case 4:
				return { type: 'equipCopy', seat, slot, copyId: pick(3) === 0 ? null : id() };
			case 5:
				return { type: 'setSlotPinned', seat, slot, pinned: pick(3) === 0 };
			case 6:
				return { type: 'equipBest', seat: pick(2) ? seat : null };
			default: {
				const ready = RARITIES.filter((id) => state.permanent.spares[id].count >= 30);
				const rarity = any(ready.length > 0 ? ready : RARITIES);
				const items = pick(4) === 0 ? [] : spareItems(content, rarity);
				return {
					type: 'exchangeSpares',
					rarity,
					itemId: any(items.length > 0 ? items : [...content.items.keys()]),
				};
			}
		}
	};

	const run = (command: ItemCommand) => {
		const before = state;
		const result = applyCommand(state, content, command);
		count(`${command.type} ${result.ok ? 'done' : 'refused'}`);
		if (!result.ok) return;
		state = result.state;
		checkStep(before, state, result.events, [], command);
	};

	for (let step = 0; step < steps; step++) {
		const before = state;
		const what = pick(50) === 0 ? 'autoAscend' : pick(12);
		if (what === 'autoAscend') {
			const permanent = { ...state.permanent, unopenedCases: { box: pick(60) } };
			const result = after({ ...state, permanent }, { type: 'autoAscended' });
			state = result.state;
			if (result.events.some(({ type }) => type === 'sparesExchanged')) count('Coach exchanges');
			const drops = result.events.flatMap((event) =>
				event.type === 'casesOpened' ? event.copies : [],
			);
			checkStep(before, state, result.events, drops);
			expect(waiting(), 'the Coach leaves no exchange waiting').toBe(0);
			checkSettled(state);
		} else if (what < 6) {
			run(randomCommand());
		} else if (what < 9) {
			let { permanent } = state;
			for (let opened = pick(30); opened >= 0; opened--) {
				const roll = rollWeighted(permanent.rng, drops);
				permanent = addCopy({ ...permanent, rng: roll.rng }, roll.value.itemId, {
					kind: 'case',
					caseId: 'box',
				});
			}
			const copies = permanent.inventory.slice(state.permanent.inventory.length);
			const result = after({ ...state, permanent }, { type: 'casesOpened', caseId: 'box', copies });
			state = result.state;
			result.events.forEach(({ type }) => count(type));
			expect(result.events.some(({ type }) => type === 'sparesExchanged')).toBe(false);
			if (waiting() > 1) count('several exchanges waiting');
			checkSettled(state);
			checkStep(before, state, result.events, copies);
			expect(
				itemPower(state, content).gte(itemPower(before, content).mul(1 - 1e-9)),
				'opening cases never lowers income',
			).toBe(true);
		} else if (what < 11) {
			// Automatic combining leaves little to combine by hand, so add some that it hasn't seen.
			const itemId = any([...content.items.keys()]);
			for (let gifts = 3; gifts > 0; gifts--) {
				const permanent = addCopy(state.permanent, itemId, { kind: 'spares' });
				const locked = pick(4) === 0;
				const inventory = permanent.inventory.with(-1, { ...permanent.inventory.at(-1)!, locked });
				state = { ...state, permanent: { ...permanent, inventory } };
			}
			const [a, b, c] = state.permanent.inventory.slice(-3).map(({ id }) => id);
			run({ type: 'combineCopies', copyIds: [a!, b!, c!] });
		} else {
			// A new team, or new ranks, slots from the tree and a player who subs in.
			const recruits = Object.fromEntries(
				SEATS.map((seat) => [
					seat,
					pick(6) === 0 ? null : recruit(any([1000, 1100, 1200, 1350, 1500]), any(SLOTS)),
				]),
			) as Record<SeatId, ReturnType<typeof recruit> | null>;
			const treeLevels = { gloves: pick(2), blade: pick(2), emblem: pick(2) };
			state = {
				...state,
				run: { ...state.run, recruits, player: { seat: any(SEATS), isIn: pick(2) === 0 } },
				permanent: { ...state.permanent, treeLevels },
			};
			const ready = state;
			state = after(state, { type: 'recruitSigned', seat: 'entry' }).state;
			checkStep(ready, state, [], []);
			expect(state.permanent.inventory).toEqual(ready.permanent.inventory);
			expect(itemPower(state, content).gte(itemPower(ready, content).mul(1 - 1e-9))).toBe(true);
		}
	}
	return done;
}

describe('the collection', () => {
	// Split up, because a slow machine needs seconds for all of them.
	it.each([0, 3, 6, 9])('never loses, duplicates or misuses a copy, from seed %i', (firstSeed) => {
		const done = new Map<string, number>();
		for (let seed = firstSeed; seed < firstSeed + 3; seed++) {
			for (const [what, times] of play(`safety-${seed}`, 250, seed % 2 === 0)) {
				done.set(what, (done.get(what) ?? 0) + times);
			}
		}
		// Otherwise the checks above would prove little.
		for (const what of [
			'combineCopies done',
			'combineCopies refused',
			'equipCopy done',
			'equipCopy refused',
			'setSlotPinned done',
			'exchangeSpares done',
			'copyUpgraded',
			'several exchanges waiting',
			'Coach exchanges',
		]) {
			expect(done.get(what) ?? 0, what).toBeGreaterThan(1);
		}
	});
});
