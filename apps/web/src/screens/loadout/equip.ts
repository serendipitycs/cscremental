import type { Command, CommandResult, Loadout, Refusal, SeatId } from '@cscremental/sim';
import { SEATS, SLOTS } from '@cscremental/sim';
import type { Place } from './collection.ts';

type Dispatch = (command: Command) => CommandResult;
type Loadouts = Readonly<Record<SeatId, Loadout>>;

/**
 * Puts a copy the player chose in a slot and pins it, because the Coach would otherwise replace it
 * after the next case. When another seat uses the copy, the two seats swap.
 */
export function equipByHand(
	dispatch: Dispatch,
	loadouts: Loadouts,
	{ seat, slot }: Place,
	copyId: number,
	from: Place | undefined,
): CommandResult {
	const previous = loadouts[seat][slot];
	if (from) {
		const emptied = dispatch({ type: 'equipCopy', ...from, copyId: null });
		if (!emptied.ok) return emptied;
	}
	const equipped = dispatch({ type: 'equipCopy', seat, slot, copyId });
	if (!equipped.ok) {
		if (from) dispatch({ type: 'equipCopy', ...from, copyId });
		return equipped;
	}
	if (from && previous) dispatch({ type: 'equipCopy', ...from, copyId: previous.copyId });
	return dispatch({ type: 'setSlotPinned', seat, slot, pinned: true });
}

export function countChangedSlots(before: Loadouts, after: Loadouts): number {
	return SEATS.flatMap((seat) =>
		SLOTS.filter((slot) => before[seat][slot]?.copyId !== after[seat][slot]?.copyId),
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
