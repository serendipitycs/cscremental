import { parseNum, SEATS, SLOTS, type Num } from '@cscremental/sim';
import { z } from 'zod';

/** An amount without a limit, stored as text. */
export const amount = z.string().transform((text, context): Num => {
	const value = parseNum(text);
	if (value && value.gte(0)) return value;
	context.addIssue({ code: 'custom', message: 'must be a non-negative number' });
	return z.NEVER;
});

export const count = z.int().nonnegative();
export const seat = z.enum(SEATS);
export const slot = z.enum(SLOTS);

export const offer = z.object({ aliasId: z.string(), favouriteSlot: slot, traitId: z.string() });
export const squadJob = z.enum(['prizeMoney', 'scouting']);

/** Every seat must be present. */
export const perSeat = <T extends z.ZodType>(value: T) => z.record(seat, value);
