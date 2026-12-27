import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { buildContent, ContentError, type Content } from './build.ts';

const DATA_DIRECTORY = join(import.meta.dirname, '..', 'data');

/** Loads content from disk, for command line tools, tests and a future server. */
export function loadContent(directory: string = DATA_DIRECTORY): Content {
	const files: Record<string, unknown> = {};
	const issues: string[] = [];

	for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
		if (!entry.isFile()) continue;
		const absolute = join(entry.parentPath, entry.name);
		const path = absolute.slice(directory.length + 1).replaceAll(sep, '/');
		try {
			files[path] = JSON.parse(readFileSync(absolute, 'utf8'));
		} catch (error) {
			issues.push(`${path}: not valid JSON (${String(error)})`);
		}
	}

	if (issues.length > 0) throw new ContentError(issues);
	return buildContent(files);
}
