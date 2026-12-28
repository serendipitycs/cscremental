import type { Content } from '@cscremental/content';
import type { SeatId, SlotId } from '@cscremental/sim';

export const SLOT_NAMES: Readonly<Record<SlotId, string>> = {
	sidearm: 'Sidearm',
	primary: 'Primary',
	gloves: 'Gloves',
	blade: 'Blade',
	emblem: 'Emblem',
};

export const seatName = (content: Content, seat: SeatId) => content.seats.get(seat)?.name ?? seat;
