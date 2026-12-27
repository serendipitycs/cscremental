import type { z } from 'zod';
import {
	caseSchema,
	itemSchema,
	treeNodeSchema,
	upgradeSchema,
	type Case,
	type Item,
	type TreeNode,
	type Upgrade,
} from './schema.ts';

/** Each map iterates in id order, so every host sees the same order. */
export interface Content {
	readonly items: ReadonlyMap<string, Item>;
	readonly cases: ReadonlyMap<string, Case>;
	readonly upgrades: ReadonlyMap<string, Upgrade>;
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

const KINDS = ['items', 'cases', 'upgrades', 'tree'];

/** Validates every file and every cross-reference, and reports all problems at once. */
export function buildContent(files: ContentFiles): Content {
	const issues: string[] = [];
	const paths = Object.keys(files).sort();

	for (const path of paths) {
		if (!KINDS.some((kind) => isFileOfKind(path, kind))) {
			issues.push(`${path}: expected <kind>/<id>.json, where kind is ${KINDS.join(', ')}`);
		}
	}

	function parseKind<T extends { id: string }>(kind: string, schema: z.ZodType<T>): Map<string, T> {
		const entries: T[] = [];
		for (const path of paths.filter((candidate) => isFileOfKind(candidate, kind))) {
			const result = schema.safeParse(files[path]);
			if (!result.success) {
				for (const issue of result.error.issues) {
					const field = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
					issues.push(`${path}: ${field}${issue.message}`);
				}
				continue;
			}
			const fileId = path.slice(kind.length + 1, -'.json'.length);
			if (result.data.id !== fileId) {
				issues.push(`${path}: id "${result.data.id}" must match the file name`);
				continue;
			}
			entries.push(result.data);
		}
		entries.sort((a, b) => (a.id < b.id ? -1 : 1));
		return new Map(entries.map((entry) => [entry.id, entry]));
	}

	const content: Content = {
		items: parseKind('items', itemSchema),
		cases: parseKind('cases', caseSchema),
		upgrades: parseKind('upgrades', upgradeSchema),
		tree: parseKind('tree', treeNodeSchema),
	};

	// Broken files would show up again here as unknown ids, so references wait for clean files.
	if (issues.length === 0) issues.push(...findReferenceIssues(content));
	if (issues.length > 0) throw new ContentError(issues);
	return content;
}

function isFileOfKind(path: string, kind: string): boolean {
	const [directory, file, ...rest] = path.split('/');
	return directory === kind && file !== undefined && file.endsWith('.json') && rest.length === 0;
}

function findReferenceIssues(content: Content): string[] {
	const issues: string[] = [];

	for (const { id, drops } of content.cases.values()) {
		const seen = new Set<string>();
		for (const { itemId } of drops) {
			if (!content.items.has(itemId)) issues.push(`cases/${id}.json: unknown item "${itemId}"`);
			if (seen.has(itemId)) issues.push(`cases/${id}.json: item "${itemId}" is listed twice`);
			seen.add(itemId);
		}
	}

	for (const { id, requires } of content.tree.values()) {
		for (const required of requires) {
			if (!content.tree.has(required)) issues.push(`tree/${id}.json: unknown node "${required}"`);
		}
	}

	for (const id of findUnreachableNodes(content.tree)) {
		issues.push(`tree/${id}.json: can never be bought because its requirements form a cycle`);
	}

	return issues;
}

function findUnreachableNodes(tree: ReadonlyMap<string, TreeNode>): string[] {
	const reachable = new Set<string>();
	let grew = true;
	while (grew) {
		grew = false;
		for (const node of tree.values()) {
			// Unknown ids count as met, because they are already reported on their own.
			const met = node.requires.every((id) => reachable.has(id) || !tree.has(id));
			if (met && !reachable.has(node.id)) {
				reachable.add(node.id);
				grew = true;
			}
		}
	}
	return [...tree.keys()].filter((id) => !reachable.has(id));
}
