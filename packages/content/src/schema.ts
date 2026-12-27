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

export const effectSchema = z.strictObject({
	stat: z.enum(['manualIncome', 'passiveIncome']),
	op: z.enum(['add', 'multiply']),
	value: amount.refine((text) => /^[^e]*[1-9]/.test(text), 'must be more than 0'),
});

/** From most common to rarest. */
const raritySchema = z.enum(['blue', 'purple', 'pink', 'red', 'gold']);

export const itemSchema = z.strictObject({
	id,
	name,
	description,
	rarity: raritySchema,
	/** The season the item belongs to. Omit for items that are always available. */
	seasonId: id.optional(),
});

export const caseSchema = z.strictObject({
	id,
	name,
	description,
	price: amount,
	drops: z.array(z.strictObject({ itemId: id, weight: z.int().positive() })).min(1),
});

export const upgradeSchema = z.strictObject({
	id,
	name,
	description,
	baseCost: amount,
	/** Each level costs this many times the previous one. */
	costGrowth: z.number().min(1),
	/** Omit for no limit. */
	maxLevel: z.int().positive().optional(),
	/** Applied once per level. */
	effects: z.array(effectSchema).min(1),
});

export const treeNodeSchema = z.strictObject({
	id,
	name,
	description,
	cost: amount,
	/** Nodes that must be owned first. */
	requires: z.array(id),
	effects: z.array(effectSchema),
});

export type Effect = z.infer<typeof effectSchema>;
export type Rarity = z.infer<typeof raritySchema>;
export type Item = z.infer<typeof itemSchema>;
export type Case = z.infer<typeof caseSchema>;
export type Upgrade = z.infer<typeof upgradeSchema>;
export type TreeNode = z.infer<typeof treeNodeSchema>;
