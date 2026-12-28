import type { Content } from '@cscremental/content';
import { SLOTS, type GameState, type OwnedCopy, type SeatId, type SlotId } from '../state.ts';
import { copyPower, favouriteBonus, seatRarity } from './power.ts';

/** Compared from left to right, so a later number only decides between equal earlier ones. */
type Score = readonly [now: number, atFullStrength: number, unchanged: number];

interface Plan {
	readonly score: Score;
	/** Copy ids in the order of the seats. */
	readonly picks: readonly (number | null)[];
}

/**
 * Fills every slot of these seats that isn't pinned with the copies that give the most power now.
 * Never takes a copy from a pinned slot or another seat. Slots that the tree hasn't opened yet are
 * filled as well, so they count from the moment it does. Returns the same state when nothing changes.
 */
export function equipSeats(
	state: GameState,
	content: Content,
	seats: readonly SeatId[],
): GameState {
	return SLOTS.reduce((next, slot) => fillSlot(next, content, slot, seats), state);
}

function fillSlot(
	state: GameState,
	content: Content,
	slot: SlotId,
	allSeats: readonly SeatId[],
): GameState {
	const { inventory, loadouts } = state.permanent;
	const seats = allSeats.filter((seat) => !loadouts[seat][slot]?.pinned);
	const taken = equippedIds(state);
	for (const seat of seats) taken.delete(loadouts[seat][slot]?.copyId ?? 0);
	const free = inventory.filter(
		({ id, itemId }) => content.items.get(itemId)?.slot === slot && !taken.has(id),
	);

	const picks = bestPicks(state, content, slot, seats, free);
	const isSame = (seat: SeatId, index: number) =>
		(picks[index] ?? null) === (loadouts[seat][slot]?.copyId ?? null);
	if (seats.every(isSame)) return state;

	const next = { ...loadouts };
	seats.forEach((seat, index) => {
		if (isSame(seat, index)) return;
		const copyId = picks[index] ?? null;
		next[seat] = { ...next[seat], [slot]: copyId === null ? null : { copyId, pinned: false } };
	});
	return { ...state, permanent: { ...state.permanent, loadouts: next } };
}

/**
 * Recruits can differ in rank and favourite slot, so giving the first seat the best copy isn't
 * always right. This finds the best way for every subset of the seats, one copy at a time.
 */
function bestPicks(
	state: GameState,
	content: Content,
	slot: SlotId,
	seats: readonly SeatId[],
	free: readonly OwnedCopy[],
): readonly (number | null)[] {
	const scores = seats.map((seat) => {
		const limit = seatRarity(state, seat);
		const favourite = favouriteBonus(state, seat, slot);
		const current = state.permanent.loadouts[seat][slot]?.copyId;
		return new Map(
			free.map((copy): [number, Score] => [
				copy.id,
				[
					limit ? toPoints(copyPower(copy, content, limit) * favourite) : 0,
					toPoints(copyPower(copy, content) * favourite),
					copy.id === current ? 1 : 0,
				],
			]),
		);
	});
	// The other seats can't use up all of a seat's favourites, so the rest never matter.
	const candidates = new Set(
		scores.flatMap((byId) =>
			[...byId]
				.sort(([, a], [, b]) => compare(b, a))
				.slice(0, seats.length)
				.map(([id]) => id),
		),
	);

	// The position is a set of seats, with one bit for each.
	const plans: (Plan | undefined)[] = [{ score: [0, 0, 0], picks: seats.map(() => null) }];
	for (const id of candidates) {
		// Downwards, so that no plan uses the same copy twice.
		for (let filled = 2 ** seats.length - 1; filled >= 0; filled--) {
			const plan = plans[filled];
			if (!plan) continue;
			scores.forEach((byId, index) => {
				const withSeat = filled | (1 << index);
				if (withSeat === filled) return;
				const score = add(plan.score, byId.get(id)!);
				const known = plans[withSeat];
				if (known && compare(known.score, score) >= 0) return;
				plans[withSeat] = { score, picks: plan.picks.with(index, id) };
			});
		}
	}
	return plans.reduce((best, plan) =>
		plan && (!best || compare(plan.score, best.score) > 0) ? plan : best,
	)!.picks;
}

/** Whole numbers add up the same in any order, so equal plans really are equal. */
const toPoints = (power: number) => Math.round(power * 1e9);

const add = (a: Score, b: Score): Score => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const compare = (a: Score, b: Score) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The copies in any slot of any seat. */
export function equippedIds({ permanent }: GameState): Set<number> {
	return new Set(
		Object.values(permanent.loadouts).flatMap((loadout) =>
			Object.values(loadout).flatMap((equipped) => (equipped ? [equipped.copyId] : [])),
		),
	);
}
