import { ContentError } from '../src/index.ts';
import { loadContent } from '../src/node.ts';

try {
	const { items, cases, upgrades, tree } = loadContent();
	console.log(
		`Content is valid. Items: ${items.size}, cases: ${cases.size}, ` +
			`upgrades: ${upgrades.size}, tree nodes: ${tree.size}`,
	);
} catch (error) {
	if (!(error instanceof ContentError)) throw error;
	console.error(error.message);
	process.exitCode = 1;
}
