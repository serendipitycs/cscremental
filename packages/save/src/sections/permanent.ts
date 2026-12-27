import { nextUint32, serializeNum, type PermanentState } from '@cscremental/sim';
import { z } from 'zod';
import type { Migration, Section } from '../section.ts';
import { amount, count, perSeat } from './fields.ts';

const uint32 = z
	.int()
	.min(0)
	.max(2 ** 32 - 1);
const rngState = z.tuple([uint32, uint32, uint32, uint32]);

const permanentV1 = z.object({
	rng: rngState,
	inventory: z.array(z.looseObject({})),
	nextCopyId: z.unknown(),
	treeNodes: z.array(z.string()),
});

/**
 * Gives every copy a wear and a lock, turns owned tree nodes into levels and adds the rest empty.
 * The old loadout is dropped, because it didn't record seats or slots. Its copies stay owned.
 */
const addWearAndLoadouts: Migration = (data) => {
	const old = permanentV1.parse(data);
	let { rng } = old;
	const inventory = old.inventory.map((copy) => {
		// Not rollWear, because a released migration must not change along with the rules.
		const roll = nextUint32(rng);
		rng = [...roll.rng];
		return { ...copy, wear: Math.floor((roll.value / 2 ** 32) * 1e6) / 1e6, locked: false };
	});
	const loadout = { sidearm: null, primary: null, gloves: null, blade: null, emblem: null };
	const spares = { count: 0, bestWear: 1 };
	return {
		rng,
		inventory,
		nextCopyId: old.nextCopyId,
		unopenedCases: {},
		rangeCaseProgress: 0,
		spares: { blue: spares, purple: spares, pink: spares, red: spares, gold: spares },
		loadouts: {
			entry: loadout,
			support: loadout,
			rifler: loadout,
			sniper: loadout,
			leader: loadout,
		},
		renown: '0e0',
		treeLevels: Object.fromEntries(old.treeNodes.map((id) => [id, 1])),
		ascensions: 0,
		bestCircuit: 0,
		subOutUnlocked: false,
		coachUnlocked: false,
		starredAliases: { entry: null, support: null, rifler: null, sniper: null, leader: null },
		lastRunAliases: [],
		latestDay: null,
	};
};

const wear = z.number().min(0).max(1);

const copy = z.object({
	id: z.int().positive(),
	itemId: z.string(),
	stars: z.literal([1, 2, 3, 4, 5]),
	wear,
	origin: z.discriminatedUnion('kind', [
		z.object({ kind: z.literal('case'), caseId: z.string() }),
		z.object({ kind: z.literal('spares') }),
	]),
	locked: z.boolean(),
});

const equipped = z.object({ copyId: z.int().positive(), pinned: z.boolean() }).nullable();
const loadout = z.object({
	sidearm: equipped,
	primary: equipped,
	gloves: equipped,
	blade: equipped,
	emblem: equipped,
});
const spares = z.object({ count, bestWear: wear });

const isUnique = (values: readonly unknown[]) => new Set(values).size === values.length;

const equippedIds = ({ loadouts }: Pick<PermanentState, 'loadouts'>) =>
	Object.values(loadouts)
		.flatMap((slots) => Object.values(slots))
		.flatMap((slot) => (slot ? [slot.copyId] : []));

export const permanentSection: Section<PermanentState> = {
	name: 'permanent',
	migrations: [addWearAndLoadouts],
	schema: z
		.object({
			rng: rngState,
			inventory: z.array(copy),
			nextCopyId: z.int().positive(),
			unopenedCases: z.record(z.string(), count),
			rangeCaseProgress: z.number().nonnegative(),
			spares: z.object({ blue: spares, purple: spares, pink: spares, red: spares, gold: spares }),
			loadouts: perSeat(loadout),
			renown: amount,
			treeLevels: z.record(z.string(), count),
			ascensions: count,
			bestCircuit: count,
			subOutUnlocked: z.boolean(),
			coachUnlocked: z.boolean(),
			starredAliases: perSeat(z.string().nullable()),
			lastRunAliases: z.array(z.string()),
			latestDay: z.iso.date().nullable(),
		})
		.refine(({ inventory }) => isUnique(inventory.map(({ id }) => id)), 'two copies share an id')
		.refine(
			({ inventory, nextCopyId }) => inventory.every(({ id }) => id < nextCopyId),
			'the next copy id is already used',
		)
		.refine((permanent) => isUnique(equippedIds(permanent)), 'a copy is equipped twice')
		.refine((permanent) => {
			const owned = new Set(permanent.inventory.map(({ id }) => id));
			return equippedIds(permanent).every((id) => owned.has(id));
		}, 'an equipped copy is not in the inventory'),
	encode: (permanent) => ({ ...permanent, renown: serializeNum(permanent.renown) }),
};
