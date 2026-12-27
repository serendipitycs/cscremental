import { parseNum, serializeNum, type Num, type RunState } from '@cscremental/sim';
import { z } from 'zod';
import type { Section } from '../section.ts';

const amount = z.string().transform((text, context): Num => {
	const value = parseNum(text);
	if (value && value.gte(0)) return value;
	context.addIssue({ code: 'custom', message: 'must be a non-negative number' });
	return z.NEVER;
});

export const runSection: Section<RunState> = {
	name: 'run',
	migrations: [],
	schema: z.object({
		tick: z.int().nonnegative(),
		money: amount,
		upgradeLevels: z.record(z.string(), z.int().nonnegative()),
	}),
	encode: (run) => ({ ...run, money: serializeNum(run.money) }),
};
