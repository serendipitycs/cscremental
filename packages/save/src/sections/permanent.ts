import type { PermanentState } from '@cscremental/sim';
import { z } from 'zod';
import type { Section } from '../section.ts';

const uint32 = z
	.int()
	.min(0)
	.max(2 ** 32 - 1);

export const permanentSection: Section<PermanentState> = {
	name: 'permanent',
	migrations: [],
	schema: z.object({
		rng: z.tuple([uint32, uint32, uint32, uint32]),
		inventory: z.record(z.string(), z.int().nonnegative()),
		loadout: z.array(z.string()),
		treeNodes: z.array(z.string()),
	}),
	encode: (permanent) => permanent,
};
