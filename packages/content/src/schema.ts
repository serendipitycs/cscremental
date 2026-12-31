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
		/** Extra targets on the range, added to the one a run starts with. */
		'extraTargets',
		/** Extra headshot radius, as a share of the original. 0.5 is 50% larger. */
		'headHitbox',
		/** Chance that a bot with a head is a bonus bot, from 0 to 0.25. */
		'bonusBots',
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

export const squadJobSchema = z.strictObject({
	id,
	name,
	description,
	/** Matches the job stored in a save. */
	job: z.enum(['prizeMoney', 'scouting']),
});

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

const contractFields = {
	id,
	name,
	description,
	cadence: z.enum(['daily', 'weekly']),
	/** The only season that uses it. Omit for a contract that can come at any time. */
	seasonId: id.optional(),
	/**
	 * Not dealt any more once the player's best circuit is this high, because it became too easy. One
	 * that already waits stays. The weeklies of a season come in any case.
	 */
	untilBestCircuit: z.int().positive().optional(),
};
const target = z.int().positive();

/** The longest streak that the range counts. A test in `sim` fails when the two differ. */
const MAX_STREAK = 20;

/** A task of the day or week. Reaching the `target` of its goal finishes it. */
export const contractSchema = z.discriminatedUnion('type', [
	/** Needs aiming. At most one of a day's contracts is of this type. */
	z.strictObject({
		...contractFields,
		type: z.literal('range'),
		goal: z.discriminatedUnion('kind', [
			z.strictObject({ kind: z.literal('headshots'), target }),
			/** Hits in a row. */
			z.strictObject({ kind: z.literal('streak'), target: target.max(MAX_STREAK) }),
		]),
	}),
	z.strictObject({
		...contractFields,
		type: z.literal('team'),
		goal: z.discriminatedUnion('kind', [
			z.strictObject({ kind: z.literal('cups'), target }),
			/** Wins of the season's own cup. */
			z.strictObject({ kind: z.literal('tourCups'), target }),
			/** The training level that one recruit must reach. */
			z.strictObject({ kind: z.literal('trainingLevel'), target }),
			/** Money, counted in seconds of what the team earns at that moment, so it always fits. */
			z.strictObject({ kind: z.literal('income'), target }),
		]),
	}),
	z.strictObject({
		...contractFields,
		type: z.literal('loadout'),
		/** Cups won with the right items equipped: one from the current season, or only blue ones. */
		goal: z.strictObject({
			kind: z.literal('cupsWearing'),
			wearing: z.enum(['tourItem', 'onlyBlue']),
			target,
		}),
	}),
]);

/** Each kind changes another part of the screen, so a player can use one of each. */
const cosmeticKindSchema = z.enum(['badgeFrame', 'rangeBackdrop', 'targetLook', 'hitEffect']);

/** Changes only how the game looks. Players keep it for good, so never delete a released one. */
export const cosmeticSchema = z.strictObject({
	id,
	name,
	description,
	kind: cosmeticKindSchema,
});

const seasonRewardSchema = z.discriminatedUnion('kind', [
	/** Cases of the season. */
	z.strictObject({ kind: z.literal('cases'), count: z.int().positive() }),
	z.strictObject({ kind: z.literal('cosmetic'), cosmeticId: id }),
	/** A matching set with one cosmetic of each kind. */
	z.strictObject({
		kind: z.literal('signatureLook'),
		cosmeticIds: z.array(id).length(cosmeticKindSchema.options.length),
	}),
	/** Renown, as a multiple of the full pay for a run that ends at the player's best circuit. */
	z.strictObject({ kind: z.literal('renown'), bestRuns: z.number().positive() }),
	/** An item of the season that the player chooses. */
	z.strictObject({ kind: z.literal('itemChoice'), rarity: raritySchema }),
]);

export const SEASON_WEEKS = 6;
const SEASON_TIERS = 30;

export const seasonSchema = z.strictObject({
	/** Saves and items keep it for good, so never delete the file of a season that has run. */
	id,
	name,
	description,
	/** The first day on the player's own calendar, such as "2027-01-11". */
	startsOn: z.iso.date(),
	caseId: id,
	/** The Tour cup and the team to beat there. Without it, screens say just "Tour cup". */
	cup: z.strictObject({ name, rival: z.strictObject({ name, description }) }).optional(),
	/** One weekly contract for each week, in order. */
	weeklies: z.array(id).length(SEASON_WEEKS),
	/** The reward of each tier, in order. */
	track: z.array(seasonRewardSchema).length(SEASON_TIERS),
});

export const COSMETIC_KINDS = cosmeticKindSchema.options;
export const RARITIES = raritySchema.options;
export const ROLES = roleSchema.options;
export const SLOTS = slotSchema.options;

export type AimUpgrade = z.infer<typeof aimUpgradeSchema>;
export type Alias = z.infer<typeof aliasSchema>;
export type Case = z.infer<typeof caseSchema>;
export type Contract = z.infer<typeof contractSchema>;
export type Cosmetic = z.infer<typeof cosmeticSchema>;
export type CosmeticKind = z.infer<typeof cosmeticKindSchema>;
export type Cup = z.infer<typeof cupSchema>;
export type Item = z.infer<typeof itemSchema>;
export type Modifier = z.infer<typeof modifierSchema>;
export type Rarity = z.infer<typeof raritySchema>;
export type Role = z.infer<typeof roleSchema>;
export type Seat = z.infer<typeof seatSchema>;
export type SquadJobContent = z.infer<typeof squadJobSchema>;
export type Season = z.infer<typeof seasonSchema>;
export type SeasonReward = z.infer<typeof seasonRewardSchema>;
export type Slot = z.infer<typeof slotSchema>;
export type TargetType = z.infer<typeof targetTypeSchema>;
export type Trait = z.infer<typeof traitSchema>;
export type TreeNode = z.infer<typeof treeNodeSchema>;
export type TreeUnlock = z.infer<typeof treeUnlockSchema>;
