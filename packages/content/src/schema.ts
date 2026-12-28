import { z } from 'zod';

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const id = z.string().regex(ID_PATTERN, 'must be kebab-case, such as "my-item"');
const name = z.string().trim().min(1);
const description = z.string().trim().min(1);

/** Amounts are strings because they can exceed the range of a JSON number. */
const amount = z
	.string()
	.regex(
		/^(0|[1-9]\d*)(\.\d+)?(e\d{1,15})?$/,
		'must be a decimal string, such as "150" or "1.5e30"',
	);
const positiveAmount = amount.refine((text) => /^[^e]*[1-9]/.test(text), 'must be more than 0');

/** Each level or purchase costs this many times the previous one. */
const costGrowth = z.number().min(1);
/** Position in the first run, starting at 1. Two entries of a kind can't share one. */
const order = z.int().positive();

/** Only the placeholder upgrades use these. Everything else has modifiers. */
export const effectSchema = z.strictObject({
	stat: z.enum(['manualIncome', 'passiveIncome']),
	op: z.enum(['add', 'multiply']),
	value: positiveAmount,
});

export const modifierSchema = z.strictObject({
	stat: z.enum([
		/** Money for a body hit. */
		'hitPay',
		/** Shots per second while holding to fire. */
		'fireRate',
		/** How fast the Focus bar fills. */
		'focusGain',
		/**
		 * Extra cases from aiming at full Focus, as a share of the others. The rules start at 0.2, so
		 * a tree node that adds "0.02" five times raises it to the limit of 0.3.
		 */
		'rangeCases',
		/** All income, from the range and the team. */
		'income',
		/** Team income at the start of a run. */
		'startingIncome',
		/** Caliber gained for each cup won. */
		'caliberGain',
		/** Price of entering a cup. */
		'cupFee',
		/** How long a cup takes. */
		'cupTime',
		/** Chance of the rarer drops. */
		'caseLuck',
		/** Share of income earned while the game is closed. */
		'awayIncome',
		/** Hours of closed-game income at most. */
		'awayHours',
	]),
	/** To lower a stat, multiply by less than 1. */
	op: z.enum(['add', 'multiply']),
	value: positiveAmount,
});

/** For everything outside the tree, which alone may raise the extra cases from aiming. */
const otherModifierSchema = modifierSchema.refine(
	({ stat }) => stat !== 'rangeCases',
	'only the tree may change rangeCases',
);

/** From most common to rarest. */
const raritySchema = z.enum(['blue', 'purple', 'pink', 'red', 'gold']);

const slotSchema = z.enum(['sidearm', 'primary', 'gloves', 'blade', 'emblem']);

/** A recruit's role is also the id of the one seat that offers them. */
export const roleSchema = z.enum(['entry', 'support', 'rifler', 'sniper', 'leader']);

export const itemSchema = z.strictObject({
	id,
	name,
	description,
	rarity: raritySchema,
	slot: slotSchema,
	/** A small bonus besides income. It doesn't grow with stars. */
	sideEffect: otherModifierSchema.optional(),
	/** The season the item belongs to. Omit for items that are always available. */
	seasonId: id.optional(),
});

export const caseSchema = z.strictObject({
	id,
	name,
	description,
	/** Price of the first one bought in a run. */
	price: amount,
	/** Omit for a price that never rises. */
	priceGrowth: costGrowth.optional(),
	/** Prices after the first ascension. Omit to keep the ones above. */
	laterRuns: z
		.strictObject({
			/** First price, as a share of the entry fee of the circuit in which the team was last placed. */
			feeShare: z.number().positive(),
			priceGrowth: costGrowth,
		})
		.optional(),
	/** The cup that puts the case on sale. Omit to sell it from the start. */
	opensAfterCupId: id.optional(),
	drops: z.array(z.strictObject({ itemId: id, weight: z.int().positive() })).min(1),
});

export const upgradeSchema = z.strictObject({
	id,
	name,
	description,
	baseCost: amount,
	costGrowth,
	/** Omit for no limit. */
	maxLevel: z.int().positive().optional(),
	/** Applied once per level. */
	effects: z.array(effectSchema).min(1),
});

export const aimUpgradeSchema = z
	.strictObject({
		id,
		name,
		description,
		baseCost: amount,
		costGrowth,
		/** Omit for no limit. */
		maxLevel: z.int().positive().optional(),
		/** Aim upgrades that must be owned first. */
		requires: z.array(id).default([]),
		/** Applied once per level. */
		modifiers: z.array(otherModifierSchema).default([]),
		/** Gained at level 1. */
		unlocks: z.array(z.enum(['autoReload', 'holdToFire'])).default([]),
	})
	.refine(
		({ modifiers, unlocks }) => modifiers.length + unlocks.length > 0,
		'needs at least one modifier or unlock',
	)
	.refine(
		({ maxLevel, modifiers }) => modifiers.length > 0 || maxLevel === 1,
		'needs maxLevel 1, because later levels would do nothing',
	);

export const seatSchema = z.strictObject({
	id: roleSchema,
	name,
	description,
	order,
	/** Price of signing the recruit, which is level 1. Later levels are training. */
	baseCost: amount,
	costGrowth,
	/** Money per second for each level. */
	incomePerLevel: positiveAmount,
	/** Each one reached multiplies the income of this seat. */
	milestones: z
		.array(z.strictObject({ level: z.int().positive(), multiplier: z.number().min(1) }))
		.refine(
			(milestones) =>
				milestones.every(({ level }, i) => i === 0 || level > milestones[i - 1]!.level),
			'levels must go up',
		),
	/** What opens the seat in the first run. Omit to open it from the start. */
	opensAfter: z
		.discriminatedUnion('kind', [
			z.strictObject({ kind: z.literal('cup'), cupId: id }),
			z.strictObject({ kind: z.literal('aimUpgrade'), aimUpgradeId: id }),
		])
		.optional(),
});

/** The cups of the first run. The endless circuits after them follow a formula. */
export const cupSchema = z.strictObject({
	id,
	name,
	description,
	order,
	entryFee: amount,
	seconds: z.int().positive(),
	/** Recruits that must be signed before entering. */
	recruitsNeeded: z.int().min(0).max(roleSchema.options.length),
	/** True if the cup only advances while the player shoots. Ignored once subbing out is unlocked. */
	needsPlayer: z.boolean(),
	/** Multiplies team income for the rest of the run. The range's own pay doesn't get it. */
	incomeMultiplier: z.number().min(1),
	/** A case given for free with each win. */
	rewardCaseId: id.optional(),
});

/** Rolled for each recruit in every run. */
export const traitSchema = z.strictObject({ id, name, description, modifier: otherModifierSchema });

export const aliasSchema = z.strictObject({
	/** Saves store this id, so it must not give the name away. Never reuse a removed one. */
	id: z.string().regex(/^alias-\d{3}$/, 'must be a number, such as "alias-001"'),
	/** Spelled exactly as the player writes it. */
	alias: z.string().regex(/^\S+$/, 'must be one word without spaces'),
	role: roleSchema,
	/** How well known the player is, from 1 for most to 3. It only decides how often they appear. */
	tier: z.literal([1, 2, 3]),
});

/** All aliases share one file, so that they can be reviewed or removed together. */
export const aliasFileSchema = z.strictObject({ aliases: z.array(aliasSchema) });

const targetFields = {
	name,
	description,
	/** How long it stays when nobody hits it. */
	seconds: z.number().positive(),
	/** In range units. The range is 160 wide and 100 high. */
	bodyRadius: z.number().positive(),
};
/** The part of all targets that this type replaces once the tree unlocks it. */
const share = z.number().positive().max(1);
const headRadius = z.number().positive();

/**
 * What can appear in the aim range. The standard target is always there, and the tree unlocks the
 * other three. A body hit fills one part of the Focus bar and a headshot two.
 */
export const targetTypeSchema = z.discriminatedUnion('id', [
	z.strictObject({ id: z.literal('standard'), ...targetFields, headRadius }),
	/** Has no head. Each hit counts as a body hit, and the last one fills extra Focus. */
	z.strictObject({
		id: z.literal('plate'),
		...targetFields,
		share,
		/** Hits it takes to fall. */
		hits: z.int().min(2),
	}),
	/** Two standard targets at once. Both hits count as headshots if they come soon enough. */
	z.strictObject({
		id: z.literal('pair'),
		...targetFields,
		headRadius,
		share,
		/** The time allowed between the two hits. */
		windowSeconds: z.number().positive(),
		touchWindowSeconds: z.number().positive(),
	}),
	/** Crosses the whole range in `seconds`. */
	z.strictObject({
		id: z.literal('runner'),
		...targetFields,
		headRadius,
		share,
		/** Fills this many times what the same hit fills on a standard target. */
		focusMultiplier: z.number().min(1),
		/** Less than 1 makes it slower on touch screens. */
		touchSpeed: z.number().positive().max(1),
		/** How far outside it a tap still counts as a body hit, in range units. */
		touchMargin: z.number().nonnegative(),
	}),
]);

const treeUnlockSchema = z.enum([
	'plateTargets',
	'pairTargets',
	'runnerTargets',
	'automaticAscending',
	'bulkOpening',
]);

export const treeNodeSchema = z
	.strictObject({
		id,
		name,
		description,
		branch: z.enum(['range', 'team', 'business', 'vault']),
		/** Renown for the first level. */
		cost: amount,
		/** Omit for a node with a single level. */
		repeat: z
			.strictObject({
				costGrowth,
				/** Omit for no limit. */
				maxLevel: z.int().min(2).optional(),
			})
			.optional(),
		/** Nodes that must be owned first. */
		requires: z.array(id),
		/** Applied once per level. */
		modifiers: z.array(modifierSchema).default([]),
		/** Gained at level 1. */
		unlocks: z.array(treeUnlockSchema).default([]),
		/** An item slot that every seat gains. */
		opensSlot: slotSchema.optional(),
	})
	.refine(
		({ modifiers, unlocks, opensSlot }) =>
			modifiers.length + unlocks.length > 0 || opensSlot !== undefined,
		'needs at least one modifier, unlock or slot',
	)
	.refine(
		({ repeat, modifiers }) => !repeat || modifiers.length > 0,
		'needs a modifier to repeat, because later levels would do nothing',
	);

export const RARITIES = raritySchema.options;
export const ROLES = roleSchema.options;
export const SLOTS = slotSchema.options;

export type AimUpgrade = z.infer<typeof aimUpgradeSchema>;
export type Alias = z.infer<typeof aliasSchema>;
export type Case = z.infer<typeof caseSchema>;
export type Cup = z.infer<typeof cupSchema>;
export type Effect = z.infer<typeof effectSchema>;
export type Item = z.infer<typeof itemSchema>;
export type Modifier = z.infer<typeof modifierSchema>;
export type Rarity = z.infer<typeof raritySchema>;
export type Role = z.infer<typeof roleSchema>;
export type Seat = z.infer<typeof seatSchema>;
export type Slot = z.infer<typeof slotSchema>;
export type TargetType = z.infer<typeof targetTypeSchema>;
export type Trait = z.infer<typeof traitSchema>;
export type TreeNode = z.infer<typeof treeNodeSchema>;
export type TreeUnlock = z.infer<typeof treeUnlockSchema>;
export type Upgrade = z.infer<typeof upgradeSchema>;
