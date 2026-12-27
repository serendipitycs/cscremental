import { builtinModules } from 'node:module';
import { dirname, relative, resolve, sep } from 'node:path';
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const ui = { group: ['react', 'react-dom', 'react/*', 'react-dom/*'], message: 'UI-free package.' };
const node = {
	regex: `^(node:|(${builtinModules.join('|')})(/|$))`,
	message: 'This code must also run in a browser.',
};
/** Lets a package import only the named packages. */
const onlyPackages = (...names) => ({
	group: ['@cscremental/*', ...names.map((name) => `!@cscremental/${name}`)],
	message: `Allowed packages here: ${names.join(', ') || 'none'}. See AGENTS.md.`,
});

const restrictImports = (...patterns) => ({
	'@typescript-eslint/no-restricted-imports': ['error', { patterns }],
});

const SIM_IMPORTS = [
	ui,
	node,
	onlyPackages('content'),
	{
		group: ['@cscremental/content', '@cscremental/content/*'],
		allowTypeImports: true,
		message: 'The simulation receives content as an argument; import types only.',
	},
];

/** Relative paths would get around the package rules above. */
const stayInPackage = {
	meta: {
		type: 'problem',
		schema: [],
		messages: { leaves: 'Import other packages by name, not by path.' },
	},
	create(context) {
		const packageOf = (path) =>
			relative(import.meta.dirname, path)
				.split(sep, 2)
				.join('/');
		const check = ({ source }) => {
			if (typeof source?.value !== 'string' || !source.value.startsWith('.')) return;
			const target = resolve(dirname(context.filename), source.value);
			if (packageOf(target) !== packageOf(context.filename)) {
				context.report({ node: source, messageId: 'leaves' });
			}
		};
		return {
			ImportDeclaration: check,
			ImportExpression: check,
			ExportNamedDeclaration: check,
			ExportAllDeclaration: check,
		};
	},
};

const PASS_TIME = 'Take the current time as an argument, so tests can control it.';
const testFiles = ['**/*.spec.ts', '**/*.fixture.ts'];

const hostGlobals = [
	'globalThis',
	'global',
	'self',
	'window',
	'document',
	'navigator',
	'localStorage',
	'sessionStorage',
	'indexedDB',
	'fetch',
	'process',
];
const nondeterministicGlobals = [
	'Date',
	'performance',
	'crypto',
	'setTimeout',
	'setInterval',
	'requestAnimationFrame',
];

export default tseslint.config(
	{ ignores: ['**/dist/**'] },
	js.configs.recommended,
	{
		files: ['**/*.{ts,tsx}'],
		extends: [tseslint.configs.recommendedTypeChecked],
		languageOptions: {
			parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
		},
		rules: {
			'@typescript-eslint/consistent-type-imports': 'error',
			'@typescript-eslint/switch-exhaustiveness-check': 'error',
		},
	},
	{
		files: ['{apps,packages,tools}/**/*.{ts,tsx}'],
		plugins: { local: { rules: { 'stay-in-package': stayInPackage } } },
		rules: { 'local/stay-in-package': 'error' },
	},
	{
		files: ['**/*.{ts,tsx}'],
		ignores: ['packages/sim/src/num.ts'],
		rules: {
			'no-restricted-imports': [
				'error',
				{ paths: [{ name: 'break_infinity.js', message: 'Use Num from @cscremental/sim.' }] },
			],
		},
	},
	{
		files: ['packages/sim/src/**/*.ts'],
		ignores: testFiles,
		rules: {
			...restrictImports(...SIM_IMPORTS),
			'no-restricted-globals': ['error', ...hostGlobals, ...nondeterministicGlobals],
			'no-restricted-properties': [
				'error',
				{ object: 'Math', property: 'random', message: 'Use the seeded generator in rng.ts.' },
			],
		},
	},
	{
		files: ['packages/sim/src/*/**/*.ts'],
		ignores: testFiles,
		rules: restrictImports(...SIM_IMPORTS, {
			group: ['**/engine.ts', '**/commands.ts', '**/tick.ts', '../index.ts'],
			allowTypeImports: true,
			message: 'These import every feature, so this would be a cycle. Use `rules` instead.',
		}),
	},
	{
		files: ['packages/content/src/**/*.ts'],
		ignores: [...testFiles, 'packages/content/src/node.ts'],
		rules: {
			...restrictImports(ui, node, onlyPackages()),
			'no-restricted-globals': ['error', ...hostGlobals],
		},
	},
	{
		files: ['packages/{format,save}/src/**/*.ts'],
		ignores: testFiles,
		rules: {
			...restrictImports(ui, node, onlyPackages('sim')),
			'no-restricted-globals': ['error', ...hostGlobals, ...nondeterministicGlobals],
		},
	},
	{
		files: ['apps/web/src/**/*.{ts,tsx}'],
		ignores: testFiles,
		extends: [reactHooks.configs.flat.recommended],
		rules: restrictImports(node, onlyPackages('content', 'format', 'save', 'sim')),
	},
	{
		files: ['tools/balance/src/**/*.ts'],
		rules: restrictImports(ui, onlyPackages('content', 'format', 'sim')),
	},
	{
		files: ['apps/web/src/**/*.{ts,tsx}', 'tools/*/src/**/*.ts'],
		// These two files connect the app to the real clock.
		ignores: [...testFiles, 'apps/web/src/main.tsx', 'apps/web/src/game/clock.ts'],
		rules: {
			'no-restricted-properties': [
				'error',
				{ object: 'Date', property: 'now', message: PASS_TIME },
				{ object: 'performance', property: 'now', message: PASS_TIME },
			],
			'no-restricted-syntax': [
				'error',
				{ selector: 'NewExpression[callee.name="Date"][arguments.length=0]', message: PASS_TIME },
			],
		},
	},
);
