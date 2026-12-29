import { nextUint32, RARITIES, serializeNum, type PermanentState } from '@cscremental/sim';
import { z } from 'zod';
import type { Migration, Section } from '../section.ts';
import { amount, count, offer, perSeat, seat, slot, squadJob } from './fields.ts';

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
		coachEnabled: false,
		starredAliases: { entry: null, support: null, rifler: null, sniper: null, leader: null },
		lastRunAliases: [],
		latestDay: null,
	};
};

const permanentV2 = z.looseObject({
	spares: z.record(z.string(), z.object({ count: z.int().min(0), bestWear: z.number() })),
});

/**
 * Splits spare copies into groups of 30 with a best wear each. Version 2 only knew the best of all,
 * which goes to the first group. The others get the worst, as they would have in version 2.
 */
const addWearsOfWaitingSpares: Migration = (data) => {
	const old = permanentV2.parse(data);
	// Not SPARES_PER_ITEM, because a released migration must not change along with the rules.
	const laterGroups = (count: number) => Math.max(0, Math.ceil(count / 30) - 1);
	const spares = Object.entries(old.spares).map(([rarity, { count, bestWear }]) => [
		rarity,
		{ count, bestWear, laterWears: Array.from({ length: laterGroups(count) }, () => 1) },
	]);
	return { ...old, spares: Object.fromEntries(spares) as unknown };
};

/** Adds Tours and what the later unlocks keep, all unused. The rules open Tours when it's time. */
const addToursAndUnlocks: Migration = (data) => ({
	...(data as object),
	tours: null,
	squadJob: null,
	mapPoints: {},
	mapChoice: 'coach',
	rivalWins: {},
	rivalSlot: null,
	academy: { prospect: null, offers: [], graduates: 0, lastGraduates: [] },
	invitationals: { medals: {}, attempts: 0, loadouts: {} },
});

/**
 * Adds the Coach toggle. Saves that already had the Coach keep him working, because they were made
 * while he always did. A new game starts with him off.
 */
const addCoachToggle: Migration = (data) => {
	const old = data as { coachUnlocked?: boolean };
	return { ...old, coachEnabled: old.coachUnlocked === true };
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
		z.object({ kind: z.literal('tour'), seasonId: z.string() }),
		z.object({ kind: z.literal('rival'), rivalId: z.string() }),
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
const spares = z.object({ count, bestWear: wear, laterWears: z.array(wear) });

const contract = z.object({ contractId: z.string(), progress: z.number().nonnegative() });
const tours = z.object({
	rng: rngState,
	contracts: z.array(contract),
	swapUsed: z.boolean(),
	seasons: z.record(
		z.string(),
		z.object({
			marks: count,
			finishedWeeklies: z.array(z.string()),
			weeklyProgress: z.number().nonnegative(),
		}),
	),
	offSeason: z.object({ marks: count, weekly: contract.nullable() }),
	itemChoices: z.array(z.object({ seasonId: z.string(), rarity: z.enum(RARITIES) })),
	looks: z.record(z.string(), z.string()),
});

const academy = z.object({
	prospect: offer.extend({ seat }).nullable(),
	offers: z.array(z.string()),
	graduates: count,
	lastGraduates: z.array(z.string()),
});

/** Doesn't check that the copies are still owned, because combining may have used them up. */
const copyIds = perSeat(z.record(slot, z.int().positive().nullable()));
const invitationals = z.object({
	medals: z.record(z.string(), z.enum(['bronze', 'silver', 'gold'])),
	attempts: count,
	loadouts: z.record(z.string(), copyIds),
});

const isUnique = (values: readonly unknown[]) => new Set(values).size === values.length;

const equippedIds = ({ loadouts }: Pick<PermanentState, 'loadouts'>) =>
	Object.values(loadouts)
		.flatMap((slots) => Object.values(slots))
		.flatMap((slot) => (slot ? [slot.copyId] : []));

export const permanentSection: Section<PermanentState> = {
	name: 'permanent',
	migrations: [addWearAndLoadouts, addWearsOfWaitingSpares, addToursAndUnlocks, addCoachToggle],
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
			coachEnabled: z.boolean(),
			starredAliases: perSeat(z.string().nullable()),
			lastRunAliases: z.array(z.string()),
			latestDay: z.iso.date().nullable(),
			tours: tours.nullable(),
			squadJob: squadJob.nullable(),
			mapPoints: z.record(z.string(), z.number().nonnegative()),
			mapChoice: z.enum(['coach', 'player']),
			rivalWins: z.record(z.string(), count),
			rivalSlot: slot.nullable(),
			academy,
			invitationals,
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
