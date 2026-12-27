import { buildContent, type Content } from './build.ts';

/** Loads the content that Vite bundled into the app. Only works in code that Vite builds. */
export function loadBundledContent(): Content {
	const modules = import.meta.glob('../data/**/*.json', { eager: true, import: 'default' });
	return buildContent(
		Object.fromEntries(
			Object.entries(modules).map(([path, data]) => [path.slice('../data/'.length), data]),
		),
	);
}
