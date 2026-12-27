import { ContentError } from '../src/index.ts';
import { loadContent } from '../src/node.ts';

try {
	const content: Readonly<Record<string, ReadonlyMap<string, unknown>>> = { ...loadContent() };
	const counts = Object.entries(content).map(([kind, entries]) => `${kind} ${entries.size}`);
	console.log(`Content is valid: ${counts.join(', ')}`);
} catch (error) {
	if (!(error instanceof ContentError)) throw error;
	console.error(error.message);
	process.exitCode = 1;
}
