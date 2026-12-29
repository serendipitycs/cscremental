import type { Content } from '@cscremental/content';
import { copyPower } from '../items/index.ts';
import { nextUint32, type RngState, type Roll } from '../rng.ts';
import { SEATS, SLOTS, type GameState, type RecruitOffer } from '../state.ts';
import { SQUAD_SIZE } from './numbers.ts';
import { unusedCopy } from './rank.ts';

const EMPTY_OFFERS = { entry: [], support: [], rifler: [], sniper: [], leader: [] };

/** True when every seat has a recruit. */
export function teamIsFull({ run }: GameState): boolean {
	return SEATS.every((seat) => run.recruits[seat]);
}

/** Offers that weren't signed, still sitting on the seats. */
export function unsignedOffers(state: GameState): RecruitOffer[] {
	const signed = new Set(
		SEATS.flatMap((seat) => {
			const aliasId = state.run.recruits[seat]?.aliasId;
			return aliasId ? [aliasId] : [];
		}),
	);
	return SEATS.flatMap((seat) => state.run.offers[seat]).filter(
		({ aliasId }) => !signed.has(aliasId),
	);
}

function pickOne<T>(rng: RngState, entries: readonly T[]): Roll<T> {
	const roll = nextUint32(rng);
	return { value: entries[Math.floor((roll.value / 2 ** 32) * entries.length)]!, rng: roll.rng };
}

function offerScore(state: GameState, content: Content, offer: RecruitOffer): number {
	const copy = unusedCopy(state, content, offer.favouriteSlot);
	return copy ? copyPower(copy, content) : 1;
}

/** The best unsigned recruits, strongest favourite-slot copies first. */
export function bestOffers(
	state: GameState,
	content: Content,
	offers: readonly RecruitOffer[],
): RecruitOffer[] {
	return [...offers]
		.toSorted(
			(a, b) =>
				offerScore(state, content, b) - offerScore(state, content, a) ||
				a.aliasId.localeCompare(b.aliasId),
		)
		.slice(0, SQUAD_SIZE);
}

/** Rolls offers for aliases that aren't on the first team, when leftover offers weren't saved. */
export function rollSquadRecruits(state: GameState, content: Content): Roll<RecruitOffer[]> {
	const taken = new Set([
		...SEATS.flatMap((seat) => state.run.recruits[seat]?.aliasId ?? []),
		...state.permanent.lastRunAliases,
	]);
	const traitIds = [...content.traits.keys()];
	let { rng } = state.permanent;
	const offers: RecruitOffer[] = [];
	if (traitIds.length === 0) return { value: offers, rng };
	const pool = [...content.aliases.values()].filter(({ id }) => !taken.has(id));
	while (offers.length < SQUAD_SIZE && pool.length > 0) {
		const alias = pickOne(rng, pool);
		rng = alias.rng;
		const slot = pickOne(rng, SLOTS);
		const trait = pickOne(slot.rng, traitIds);
		rng = trait.rng;
		offers.push({ aliasId: alias.value.id, favouriteSlot: slot.value, traitId: trait.value });
		pool.splice(
			pool.findIndex(({ id }) => id === alias.value.id),
			1,
		);
	}
	return { value: offers, rng };
}

export function clearOffers(state: GameState): GameState {
	if (SEATS.every((seat) => state.run.offers[seat].length === 0)) return state;
	return { ...state, run: { ...state.run, offers: EMPTY_OFFERS } };
}
