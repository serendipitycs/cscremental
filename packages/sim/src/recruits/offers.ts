import type { Content } from '@cscremental/content';
import { isSeatOpen } from '../cups/index.ts';
import { copyPower, openSlots } from '../items/index.ts';
import { nextUint32, rollWeighted, type RngState, type Roll } from '../rng.ts';
import {
	SEATS,
	SLOTS,
	type GameState,
	type RecruitOffer,
	type SeatId,
	type SlotId,
} from '../state.ts';
import { OFFERS_PER_SEAT, TIER_WEIGHTS } from './numbers.ts';

/** Rolls offers for every open seat that has neither a recruit nor offers. */
export function fillOffers(state: GameState, content: Content): GameState {
	let next = state;
	for (const seat of SEATS) {
		const { recruits, offers } = next.run;
		if (recruits[seat] || offers[seat].length > 0 || !isSeatOpen(next, content, seat)) continue;
		const roll = rollOffers(next, content, seat);
		if (roll.value.length === 0) continue;
		next = {
			...next,
			run: { ...next.run, offers: { ...offers, [seat]: roll.value } },
			permanent: { ...next.permanent, rng: roll.rng },
		};
	}
	return next;
}

function rollOffers(state: GameState, content: Content, seat: SeatId): Roll<RecruitOffer[]> {
	const { starredAliases, lastRunAliases } = state.permanent;
	const traitIds = [...content.traits.keys()];
	const aliases = [...content.aliases.values()].filter(({ role }) => role === seat);
	const starred = aliases.find(({ id }) => id === starredAliases[seat]);
	let candidates = aliases
		.filter((alias) => alias !== starred && !lastRunAliases.includes(alias.id))
		.map(({ id, tier }) => ({ id, weight: TIER_WEIGHTS[tier] }));

	let { rng } = state.permanent;
	const offers: RecruitOffer[] = [];
	const add = (aliasId: string) => {
		const slot = pickOne(rng, SLOTS);
		const trait = pickOne(slot.rng, traitIds);
		rng = trait.rng;
		offers.push({ aliasId, favouriteSlot: slot.value, traitId: trait.value });
	};

	// Content without traits can't make a recruit. Only small sets of test content have none.
	if (traitIds.length === 0) return { value: offers, rng };
	if (starred) add(starred.id);
	while (offers.length < OFFERS_PER_SEAT && candidates.length > 0) {
		const roll = rollWeighted(rng, candidates);
		rng = roll.rng;
		candidates = candidates.filter((candidate) => candidate !== roll.value);
		add(roll.value.id);
	}
	return { value: offers, rng };
}

function pickOne<T>(rng: RngState, entries: readonly T[]): Roll<T> {
	const roll = nextUint32(rng);
	return { value: entries[Math.floor((roll.value / 2 ** 32) * entries.length)]!, rng: roll.rng };
}

/**
 * The position of the Coach's pick, or null without offers. He takes the recruit whose favourite slot
 * raises the team's power most, and the first one if several are equal. A starred alias comes first.
 */
export function coachPick(state: GameState, content: Content, seat: SeatId): number | null {
	const offers = state.run.offers[seat];
	if (offers.length === 0) return null;
	const values = offers.map(({ favouriteSlot }) => {
		const isUsed = openSlots(state, content).includes(favouriteSlot);
		if (!isUsed || !state.permanent.loadouts[seat][favouriteSlot]) return 0;
		// Slots count as the average of the five seats, so what matters is this seat's share of it.
		const powerOf = (other: SeatId) => equippedPower(state, content, other, favouriteSlot);
		return powerOf(seat) / SEATS.reduce((sum, other) => sum + powerOf(other), 0);
	});
	return values.indexOf(Math.max(...values));
}

/** At full strength, because every recruit can get there during the run. An empty slot is 1. */
function equippedPower(
	{ permanent }: GameState,
	content: Content,
	seat: SeatId,
	slot: SlotId,
): number {
	const copyId = permanent.loadouts[seat][slot]?.copyId;
	const copy = permanent.inventory.find(({ id }) => id === copyId);
	return copy ? copyPower(copy, content) : 1;
}
