import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const ui = { group: ['react', 'react-dom', 'react/*', 'react-dom/*'], message: 'UI-free package.' };
const node = { group: ['node:*'], message: 'This code must also run in a browser.' };
const app = {
	group: ['@cscremental/web', '**/apps/**'],
	message: 'Packages never import the app.',
};

const restrictImports = (...patterns) => ({
	'no-restricted-imports': 'off',
	'@typescript-eslint/no-restricted-imports': ['error', { patterns }],
});

const PASS_TIME = 'Take the current time as an argument, so tests can control it.';
const testFiles = ['**/*.spec.ts', '**/*.fixture.ts'];

const hostGlobals = [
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
		files: ['packages/sim/src/**/*.ts'],
		ignores: testFiles,
		rules: {
			...restrictImports(ui, node, app, {
				group: ['@cscremental/*'],
				allowTypeImports: true,
				message: 'The simulation receives content as an argument; import types only.',
			}),
			'no-restricted-globals': ['error', ...hostGlobals, ...nondeterministicGlobals],
			'no-restricted-properties': [
				'error',
				{ object: 'Math', property: 'random', message: 'Use the seeded generator in rng.ts.' },
			],
		},
	},
	{
		files: ['packages/content/src/**/*.ts'],
		ignores: [...testFiles, 'packages/content/src/node.ts'],
		rules: {
			...restrictImports(ui, node, app, {
				group: ['@cscremental/*'],
				message: 'Content is the bottom layer and imports no other package.',
			}),
			'no-restricted-globals': ['error', ...hostGlobals],
		},
	},
	{
		files: ['packages/format/src/**/*.ts'],
		ignores: testFiles,
		rules: {
			...restrictImports(ui, node, app),
			'no-restricted-globals': ['error', ...hostGlobals, ...nondeterministicGlobals],
		},
	},
	{
		files: ['packages/save/src/**/*.ts'],
		ignores: testFiles,
		rules: {
			...restrictImports(ui, node, app),
			'no-restricted-globals': ['error', ...hostGlobals, ...nondeterministicGlobals],
		},
	},
	{
		files: ['apps/web/src/**/*.{ts,tsx}'],
		ignores: testFiles,
		extends: [reactHooks.configs.flat.recommended],
		rules: restrictImports(node),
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
