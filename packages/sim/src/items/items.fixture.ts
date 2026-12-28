import { createEngine } from '../engine.ts';
import type { GameEvent } from '../events.ts';
import { content } from '../content.fixture.ts';
import {
	createGameState,
	SEATS,
	type EquippedCopy,
	type GameState,
	type OwnedCopy,
	type PermanentState,
	type Recruit,
	type SeatId,
	type SlotId,
	type Stars,
} from '../state.ts';

export const recruit = (caliber: number, favouriteSlot: SlotId = 'emblem'): Recruit => ({
	aliasId: 'alias-001',
	favouriteSlot,
	traitId: 'closer',
	caliber,
	trainingLevel: 1,
});

export const LEGEND = 1500;

/** Five recruits of one rank. Nobody likes an open slot unless `favourites` says so. */
export const team = (caliber = LEGEND, favourites: Partial<Record<SeatId, SlotId>> = {}) =>
	Object.fromEntries(SEATS.map((seat) => [seat, recruit(caliber, favourites[seat])])) as Record<
		SeatId,
		Recruit
	>;

export const copy = (id: number, itemId: string, change: Partial<OwnedCopy> = {}): OwnedCopy => ({
	id,
	itemId,
	stars: 1,
	wear: 0.5,
	origin: { kind: 'case', caseId: 'box' },
	locked: false,
	...change,
});

/** Copies of one item with ids from `firstId` and these wears. */
export const copies = (
	firstId: number,
	itemId: string,
	wears: readonly number[],
	stars: Stars = 1,
) => wears.map((wear, index) => copy(firstId + index, itemId, { wear, stars }));

/** A team of Legends that owns these copies and has nothing equipped. */
export function owning(
	inventory: readonly OwnedCopy[],
	permanent: Partial<PermanentState> = {},
): GameState {
	const fresh = createGameState('items');
	return {
		...fresh,
		run: { ...fresh.run, recruits: team() },
		permanent: {
			...fresh.permanent,
			inventory,
			nextCopyId: Math.max(0, ...inventory.map(({ id }) => id)) + 1,
			...permanent,
		},
	};
}

/** Puts copies in the first seats, in order. */
export function equip(
	state: GameState,
	slot: SlotId,
	copyIds: readonly number[],
	pinned = false,
): GameState {
	const loadouts = { ...state.permanent.loadouts };
	copyIds.forEach((copyId, index) => {
		const seat = SEATS[index]!;
		loadouts[seat] = { ...loadouts[seat], [slot]: { copyId, pinned } satisfies EquippedCopy };
	});
	return { ...state, permanent: { ...state.permanent, loadouts } };
}

/** Lets every feature react to an event, as if another feature had just emitted it. */
export function after(state: GameState, event: GameEvent, withContent = content) {
	const engine = createEngine(withContent);
	engine.rules.emit(event);
	const next = engine.deliver(state);
	return { state: next, events: engine.events.slice(1) };
}

export const CASES_OPENED: GameEvent = { type: 'casesOpened', caseId: 'box', copies: [] };

export const slotIds = (state: GameState, slot: SlotId) =>
	SEATS.map((seat) => state.permanent.loadouts[seat][slot]?.copyId ?? null);
