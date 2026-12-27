import type { z } from 'zod';
import {
	aimUpgradeSchema,
	aliasFileSchema,
	caseSchema,
	cupSchema,
	itemSchema,
	roleSchema,
	seatSchema,
	targetTypeSchema,
	traitSchema,
	treeNodeSchema,
	upgradeSchema,
	type AimUpgrade,
	type Alias,
	type Case,
	type Cup,
	type Item,
	type Role,
	type Seat,
	type TargetType,
	type Trait,
	type TreeNode,
	type Upgrade,
} from './schema.ts';

/**
 * Every host sees the same order: seats and cups iterate in the order the first run opens them, and
 * the other maps by id.
 */
export interface Content {
	readonly items: ReadonlyMap<string, Item>;
	readonly cases: ReadonlyMap<string, Case>;
	/** The placeholder upgrades. Aim upgrades and seats replace them. */
	readonly upgrades: ReadonlyMap<string, Upgrade>;
	readonly aimUpgrades: ReadonlyMap<string, AimUpgrade>;
	readonly seats: ReadonlyMap<Role, Seat>;
	readonly cups: ReadonlyMap<string, Cup>;
	readonly traits: ReadonlyMap<string, Trait>;
	readonly aliases: ReadonlyMap<string, Alias>;
	readonly targets: ReadonlyMap<TargetType['id'], TargetType>;
	readonly tree: ReadonlyMap<string, TreeNode>;
}

/** Parsed JSON keyed by path relative to the data directory, such as `items/my-item.json`. */
export type ContentFiles = Readonly<Record<string, unknown>>;

export class ContentError extends Error {
	readonly issues: readonly string[];

	constructor(issues: readonly string[]) {
		super(`Invalid content:\n${issues.map((issue) => `  - ${issue}`).join('\n')}`);
		this.name = 'ContentError';
		this.issues = issues;
	}
}

/** Directories with one file per entry. */
const KINDS = [
	'items',
	'cases',
	'upgrades',
	'aim-upgrades',
	'seats',
	'cups',
	'recruits/traits',
	'targets',
	'tree',
];
const ALIAS_FILE = 'recruits/aliases.json';

/** Three offers, plus the alias that is skipped because it was signed in the last run. */
const MIN_ALIASES_PER_ROLE = 4;

/** Validates every file and every cross-reference, and reports all problems at once. */
export function buildContent(files: ContentFiles): Content {
	const issues: string[] = [];
	const paths = Object.keys(files).sort();

	for (const path of paths) {
		if (path !== ALIAS_FILE && !KINDS.some((kind) => isFileOfKind(path, kind))) {
			issues.push(
				`${path}: expected ${ALIAS_FILE} or <kind>/<id>.json, where kind is ${KINDS.join(', ')}`,
			);
		}
	}

	function parseFile<T>(path: string, schema: z.ZodType<T>): T | null {
		const result = schema.safeParse(files[path]);
		if (result.success) return result.data;
		for (const issue of result.error.issues) {
			const field = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
			issues.push(`${path}: ${field}${issue.message}`);
		}
		return null;
	}

	function parseKind<T extends { id: string }>(
		kind: string,
		schema: z.ZodType<T>,
		compare: (a: T, b: T) => number = byId,
	): Map<T['id'], T> {
		const entries: T[] = [];
		for (const path of paths.filter((candidate) => isFileOfKind(candidate, kind))) {
			const entry = parseFile(path, schema);
			if (!entry) continue;
			const fileId = path.slice(kind.length + 1, -'.json'.length);
			if (entry.id !== fileId) {
				issues.push(`${path}: id "${entry.id}" must match the file name`);
				continue;
			}
			entries.push(entry);
		}
		return new Map(entries.sort(compare).map((entry) => [entry.id, entry]));
	}

	function parseAliases(): Map<string, Alias> {
		if (!Object.hasOwn(files, ALIAS_FILE)) return new Map();
		const aliases = parseFile(ALIAS_FILE, aliasFileSchema)?.aliases ?? [];
		// Checked before the map is built, because the map would hide a repeated id.
		for (const id of findRepeated(aliases.map((alias) => alias.id))) {
			issues.push(`${ALIAS_FILE}: id "${id}" is used twice`);
		}
		return new Map(aliases.toSorted(byId).map((alias) => [alias.id, alias]));
	}

	const content: Content = {
		items: parseKind('items', itemSchema),
		cases: parseKind('cases', caseSchema),
		upgrades: parseKind('upgrades', upgradeSchema),
		aimUpgrades: parseKind('aim-upgrades', aimUpgradeSchema),
		seats: parseKind('seats', seatSchema, byOrder),
		cups: parseKind('cups', cupSchema, byOrder),
		traits: parseKind('recruits/traits', traitSchema),
		aliases: parseAliases(),
		targets: parseKind('targets', targetTypeSchema),
		tree: parseKind('tree', treeNodeSchema),
	};

	// Broken files would show up again here as unknown ids, so references wait for clean files.
	if (issues.length === 0) issues.push(...findReferenceIssues(content));
	if (issues.length > 0) throw new ContentError(issues);
	return content;
}

function isFileOfKind(path: string, kind: string): boolean {
	return (
		path.startsWith(`${kind}/`) &&
		path.endsWith('.json') &&
		!path.slice(kind.length + 1).includes('/')
	);
}

function byId(a: { id: string }, b: { id: string }): number {
	return a.id < b.id ? -1 : 1;
}

function byOrder(a: { id: string; order: number }, b: { id: string; order: number }): number {
	return a.order - b.order || byId(a, b);
}

function findRepeated<T>(values: readonly T[]): Set<T> {
	return new Set(values.filter((value, index) => values.indexOf(value) !== index));
}

function findReferenceIssues(content: Content): string[] {
	const issues: string[] = [];

	for (const { id, drops, opensAfterCupId } of content.cases.values()) {
		const seen = new Set<string>();
		for (const { itemId } of drops) {
			if (!content.items.has(itemId)) issues.push(`cases/${id}.json: unknown item "${itemId}"`);
			if (seen.has(itemId)) issues.push(`cases/${id}.json: item "${itemId}" is listed twice`);
			seen.add(itemId);
		}
		if (opensAfterCupId !== undefined && !content.cups.has(opensAfterCupId)) {
			issues.push(`cases/${id}.json: unknown cup "${opensAfterCupId}"`);
		}
	}

	for (const { id, rewardCaseId } of content.cups.values()) {
		if (rewardCaseId !== undefined && !content.cases.has(rewardCaseId)) {
			issues.push(`cups/${id}.json: unknown case "${rewardCaseId}"`);
		}
	}

	for (const { id, opensAfter } of content.seats.values()) {
		if (opensAfter?.kind === 'cup' && !content.cups.has(opensAfter.cupId)) {
			issues.push(`seats/${id}.json: unknown cup "${opensAfter.cupId}"`);
		}
		if (opensAfter?.kind === 'aimUpgrade' && !content.aimUpgrades.has(opensAfter.aimUpgradeId)) {
			issues.push(`seats/${id}.json: unknown aim upgrade "${opensAfter.aimUpgradeId}"`);
		}
	}

	for (const kind of ['seats', 'cups'] as const) {
		const orders = [...content[kind].values()].map(({ order }) => order);
		for (const order of findRepeated(orders)) issues.push(`${kind}: order ${order} is used twice`);
	}

	issues.push(
		...findRangeLimitIssues(content),
		...findRequirementIssues('aim-upgrades', 'aim upgrade', content.aimUpgrades),
		...findRequirementIssues('tree', 'node', content.tree),
		...findFirstRunDeadEnds(content),
		...findAliasIssues([...content.aliases.values()]),
	);
	return issues;
}

/** What tree nodes may add to the 20% extra cases from aiming, because 30% is the limit. */
const MAX_ADDED_RANGE_CASES = 0.1;

function findRangeLimitIssues({ targets, tree }: Content): string[] {
	const issues: string[] = [];

	let share = 0;
	for (const target of targets.values()) if (target.id !== 'standard') share += target.share;
	if (share >= 1) issues.push('targets: shares leave no room for standard targets');

	let added = 0;
	for (const { id, modifiers, repeat } of tree.values()) {
		for (const { stat, op, value } of modifiers) {
			if (stat !== 'rangeCases') continue;
			if (op !== 'add') issues.push(`tree/${id}.json: rangeCases can only be added to`);
			else added += Number(value) * (repeat ? (repeat.maxLevel ?? Infinity) : 1);
		}
	}
	// Leaves room for rounding, because 0.02 five times isn't exactly 0.1.
	if (added > MAX_ADDED_RANGE_CASES + 1e-9) {
		issues.push(
			`tree: nodes add ${added} to rangeCases, and the limit is ${MAX_ADDED_RANGE_CASES}`,
		);
	}
	return issues;
}

/** Plays the first run without prices, and reports what the player could never reach. */
function findFirstRunDeadEnds({ seats, cups }: Content): string[] {
	const won = new Set<string>();
	// Unknown cups count as won, because they are already reported on their own.
	const isOpen = ({ opensAfter }: Seat) =>
		opensAfter?.kind !== 'cup' || won.has(opensAfter.cupId) || !cups.has(opensAfter.cupId);
	const openSeats = () => [...seats.values()].filter(isOpen).length;

	for (const cup of cups.values()) {
		if (openSeats() < cup.recruitsNeeded) {
			return [
				`cups/${cup.id}.json: needs ${cup.recruitsNeeded} recruits, but seats open by then: ${openSeats()}`,
			];
		}
		won.add(cup.id);
	}
	return [];
}

function findAliasIssues(aliases: readonly Alias[]): string[] {
	// The file is optional, so that small sets of test content don't need one.
	if (aliases.length === 0) return [];
	const issues: string[] = [];
	for (const alias of findRepeated(aliases.map((entry) => entry.alias.toLowerCase()))) {
		issues.push(`${ALIAS_FILE}: alias "${alias}" is listed twice`);
	}
	for (const role of roleSchema.options) {
		const count = aliases.filter((entry) => entry.role === role).length;
		if (count < MIN_ALIASES_PER_ROLE) {
			issues.push(
				`${ALIAS_FILE}: role "${role}" has ${count} aliases and needs ${MIN_ALIASES_PER_ROLE}`,
			);
		}
	}
	return issues;
}

type Requiring = ReadonlyMap<string, { readonly id: string; readonly requires: readonly string[] }>;

function findRequirementIssues(kind: string, label: string, entries: Requiring): string[] {
	const issues: string[] = [];
	for (const { id, requires } of entries.values()) {
		for (const required of requires) {
			if (!entries.has(required)) issues.push(`${kind}/${id}.json: unknown ${label} "${required}"`);
		}
	}
	for (const id of findUnreachable(entries)) {
		issues.push(`${kind}/${id}.json: can never be bought because its requirements form a cycle`);
	}
	return issues;
}

function findUnreachable(entries: Requiring): string[] {
	const reachable = new Set<string>();
	let grew = true;
	while (grew) {
		grew = false;
		for (const entry of entries.values()) {
			// Unknown ids count as met, because they are already reported on their own.
			const met = entry.requires.every((id) => reachable.has(id) || !entries.has(id));
			if (met && !reachable.has(entry.id)) {
				reachable.add(entry.id);
				grew = true;
			}
		}
	}
	return [...entries.keys()].filter((id) => !reachable.has(id));
}
