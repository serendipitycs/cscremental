import type { PermanentState } from '@cscremental/sim';
import { z } from 'zod';
import type { Section } from '../section.ts';

const uint32 = z
	.int()
	.min(0)
	.max(2 ** 32 - 1);

const copy = z.object({
	id: z.int().positive(),
	itemId: z.string(),
	stars: z.literal([1, 2, 3, 4, 5]),
	origin: z.discriminatedUnion('kind', [z.object({ kind: z.literal('case'), caseId: z.string() })]),
});

const isUnique = (values: readonly unknown[]) => new Set(values).size === values.length;

export const permanentSection: Section<PermanentState> = {
	name: 'permanent',
	migrations: [],
	schema: z
		.object({
			rng: z.tuple([uint32, uint32, uint32, uint32]),
			inventory: z.array(copy),
			nextCopyId: z.int().positive(),
			loadout: z.array(z.int().positive()),
			treeNodes: z.array(z.string()),
		})
		.refine(({ inventory }) => isUnique(inventory.map(({ id }) => id)), 'two copies share an id')
		.refine(
			({ inventory, nextCopyId }) => inventory.every(({ id }) => id < nextCopyId),
			'the next copy id is already used',
		)
		.refine(({ loadout }) => isUnique(loadout), 'a copy is equipped twice')
		.refine(({ inventory, loadout }) => {
			const owned = new Set(inventory.map(({ id }) => id));
			return loadout.every((id) => owned.has(id));
		}, 'an equipped copy is not in the inventory')
		.refine(({ treeNodes }) => isUnique(treeNodes), 'a tree node is owned twice'),
	encode: (permanent) => permanent,
};
