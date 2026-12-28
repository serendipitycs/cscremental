import type { Command, CommandResult, Loadout, Refusal, SeatId, SlotId } from '@cscremental/sim';
import { SEATS } from '@cscremental/sim';
import type { Place } from './collection.ts';

type Dispatch = (command: Command) => CommandResult;
type Loadouts = Readonly<Record<SeatId, Loadout>>;

/**
 * Puts a copy the player chose in a slot and pins it, because the Coach would otherwise replace it
 * after the next case. When another seat uses the copy, the rules let the two seats trade.
 */
export function equipByHand(dispatch: Dispatch, place: Place, copyId: number): CommandResult {
	const equipped = dispatch({ type: 'equipCopy', ...place, copyId });
	return equipped.ok ? dispatch({ type: 'setSlotPinned', ...place, pinned: true }) : equipped;
}

/** Leaves out closed slots. They fill up as well, but the player can't see them yet. */
export function countChangedSlots(
	before: Loadouts,
	after: Loadouts,
	open: readonly SlotId[],
): number {
	return SEATS.flatMap((seat) =>
		open.filter((slot) => before[seat][slot]?.copyId !== after[seat][slot]?.copyId),
	).length;
}

const REFUSALS: Readonly<Record<Refusal, string>> = {
	'unknown-id': 'That copy is gone. It may have just been combined.',
	'too-expensive': 'You don’t have enough spare copies.',
	'max-level': 'It already has 5 stars.',
	locked: 'That isn’t unlocked yet.',
	unavailable: 'That isn’t possible right now.',
	'not-built': 'This doesn’t work yet in this version.',
};

export const refusalText = (reason: Refusal) => REFUSALS[reason];
