import { loadContent } from '@cscremental/content/node';
import {
	applyCommand,
	casePrice,
	copyPower,
	createGameState,
	itemPower,
	num,
	placementCircuit,
	RARITIES,
	SEATS,
	SLOTS,
	type EquippedCopy,
	type GameState,
	type Loadout,
	type OwnedCopy,
	type SeatId,
	type SlotId,
	type Stars,
} from '@cscremental/sim';
import { describe, expect, it } from 'vitest';

const content = loadContent();
const CASE = 'warmup-case';
const aliases = [...content.aliases.keys()];
const traitId = [...content.traits.keys()][0]!;

const copy = (id: number, itemId: string, stars: Stars, wear: number): OwnedCopy => ({
	id,
	itemId,
	stars,
	wear,
	origin: { kind: 'case', caseId: CASE },
	locked: false,
});

function filledLoadouts(
	itemId: (slot: SlotId) => string,
	stars: Stars,
	wear: number,
): { inventory: OwnedCopy[]; loadouts: GameState['permanent']['loadouts']; nextCopyId: number } {
	const inventory: OwnedCopy[] = [];
	let id = 1;
	const loadouts = Object.fromEntries(
		SEATS.map((seat) => {
			const slots = Object.fromEntries(
				SLOTS.map((slot) => {
					inventory.push(copy(id, itemId(slot), stars, wear));
					const equipped: EquippedCopy = { copyId: id, pinned: false };
					id++;
					return [slot, equipped];
				}),
			) as Record<SlotId, EquippedCopy>;
			return [seat, slots as Loadout];
		}),
	) as Record<SeatId, Loadout>;
	return { inventory, loadouts, nextCopyId: id };
}

describe('drops over many cases', () => {
	it('match the odds of the design, within normal random variation', () => {
		const opened = 20_000;
		const fresh = createGameState('drops');
		const state: GameState = {
			...fresh,
			run: { ...fresh.run, cupsWon: 1 },
			permanent: {
				...fresh.permanent,
				unopenedCases: { [CASE]: opened },
				treeLevels: { 'gloves-slot': 1, 'bulk-opening': 1 },
			},
		};
		const result = applyCommand(state, content, {
			type: 'openCases',
			caseId: CASE,
			count: opened,
		});
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		const copies = result.events.flatMap((event) =>
			event.type === 'casesOpened' ? event.copies : [],
		);
		expect(copies).toHaveLength(opened);

		const counts = Object.fromEntries(RARITIES.map((rarity) => [rarity, 0])) as Record<
			(typeof RARITIES)[number],
			number
		>;
		for (const dropped of copies) {
			const rarity = content.items.get(dropped.itemId)?.rarity;
			if (rarity) counts[rarity]++;
		}
		const share = (rarity: (typeof RARITIES)[number]) => counts[rarity] / opened;
		// Between four and eight standard deviations from the design odds, so only a real change fails.
		expect(share('blue')).toBeGreaterThan(0.73);
		expect(share('blue')).toBeLessThan(0.77);
		expect(share('purple')).toBeGreaterThan(0.17);
		expect(share('purple')).toBeLessThan(0.21);
		expect(share('pink')).toBeGreaterThan(0.04);
		expect(share('pink')).toBeLessThan(0.055);
		expect(share('red')).toBeGreaterThan(0.007);
		expect(share('red')).toBeLessThan(0.015);
		expect(share('gold')).toBeGreaterThan(0.0005);
		expect(share('gold')).toBeLessThan(0.004);
	});
});

it('never lets the best wear beat the next star or rarity', () => {
	for (const [index, rarity] of RARITIES.entries()) {
		for (const stars of [1, 2, 3, 4] as const) {
			const best = copyPower(copy(1, `launch-blade-${rarity}`, stars, 0), content);
			const nextStar = copyPower(
				copy(2, `launch-blade-${rarity}`, (stars + 1) as Stars, 1),
				content,
			);
			expect(best).toBeLessThan(nextStar);
		}
		const next = RARITIES[index + 1];
		if (!next) continue;
		for (const stars of [1, 2, 3, 4, 5] as const) {
			const best = copyPower(copy(1, `launch-blade-${rarity}`, stars, 0), content);
			const worse = copyPower(copy(2, `launch-blade-${next}`, stars, 1), content);
			expect(best).toBeLessThan(worse);
		}
	}
});

describe('unequipping before the last recruit is signed', () => {
	function laterTeam(unequip: boolean): GameState {
		const fresh = createGameState('unequip');
		const { inventory, loadouts, nextCopyId } = filledLoadouts(
			(slot) => `launch-${slot}-gold`,
			5,
			0.01,
		);
		const recruits = {
			...fresh.run.recruits,
			...Object.fromEntries(
				SEATS.filter((seat) => seat !== 'leader').map((seat, index) => [
					seat,
					{
						aliasId: aliases[index]!,
						favouriteSlot: 'sidearm' as const,
						traitId,
						caliber: 1500,
						trainingLevel: 1,
					},
				]),
			),
			leader: null,
		};
		let state: GameState = {
			run: {
				...fresh.run,
				tick: 20_000,
				money: num('1e20'),
				recruits,
				offers: {
					...fresh.run.offers,
					leader: [{ aliasId: aliases[10]!, favouriteSlot: 'sidearm', traitId }],
				},
				circuit: 1,
				startCircuit: 1,
			},
			permanent: {
				...fresh.permanent,
				ascensions: 5,
				bestCircuit: 40,
				coachUnlocked: true,
				coachEnabled: true,
				subOutUnlocked: true,
				inventory,
				nextCopyId,
				loadouts,
				treeLevels: { 'gloves-slot': 1, 'blade-slot': 1, 'emblem-slot': 1 },
			},
			session: fresh.session,
		};
		if (unequip) {
			for (const seat of SEATS) {
				for (const slot of SLOTS) {
					const result = applyCommand(state, content, {
						type: 'equipCopy',
						seat,
						slot,
						copyId: null,
					});
					if (result.ok) state = result.state;
				}
			}
		}
		const signed = applyCommand(state, content, { type: 'signRecruit', seat: 'leader', offer: 0 });
		if (!signed.ok) throw new Error(signed.reason);
		return signed.state;
	}

	it('does not make cases cheaper', () => {
		const kept = laterTeam(false);
		const stripped = laterTeam(true);
		expect(stripped.run.startCircuit).toBe(kept.run.startCircuit);
		expect(placementCircuit(stripped, content)).toBe(placementCircuit(kept, content));
		expect(itemPower(stripped, content).toString()).toBe(itemPower(kept, content).toString());
		expect(casePrice(stripped, content, CASE)?.toString()).toBe(
			casePrice(kept, content, CASE)?.toString(),
		);
		expect(kept.run.startCircuit).toBeGreaterThan(1);
	});
});

describe('a later run with real items', () => {
	it('is placed above Circuit 1 once the team is signed', () => {
		const fresh = createGameState('later');
		const { inventory, loadouts, nextCopyId } = filledLoadouts(
			(slot) => `launch-${slot}-gold`,
			3,
			0.2,
		);
		const offer = (index: number) => [
			{ aliasId: aliases[index]!, favouriteSlot: 'sidearm' as const, traitId },
		];
		const offers = {
			entry: offer(0),
			support: offer(1),
			rifler: offer(2),
			sniper: offer(3),
			leader: offer(4),
		};
		let state: GameState = {
			...fresh,
			run: {
				...fresh.run,
				tick: 100,
				offers,
			},
			permanent: {
				...fresh.permanent,
				ascensions: 3,
				bestCircuit: 20,
				coachUnlocked: true,
				coachEnabled: true,
				subOutUnlocked: true,
				inventory,
				nextCopyId,
				loadouts,
				treeLevels: { 'gloves-slot': 1, 'blade-slot': 1, 'emblem-slot': 1 },
			},
		};
		const signed = applyCommand(state, content, { type: 'signCoachPicks' });
		expect(signed.ok).toBe(true);
		if (!signed.ok) return;
		state = signed.state;
		expect(SEATS.every((seat) => state.run.recruits[seat])).toBe(true);
		expect(state.run.circuit).toBeGreaterThan(1);
		expect(state.run.startCircuit).toBe(state.run.circuit);
		expect(casePrice(state, content, CASE)).not.toBeNull();
	});
});
