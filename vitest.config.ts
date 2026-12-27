import { defineConfig } from 'vitest/config';

const BALANCE = 'tools/balance/src/**/*.balance.spec.ts';
const LONG = 'tools/balance/src/**/*.long.spec.ts';

export default defineConfig({
	test: {
		projects: [
			{
				test: {
					name: 'unit',
					include: ['{apps,packages,tools}/*/src/**/*.spec.ts'],
					exclude: [BALANCE, LONG],
				},
			},
			{ test: { name: 'balance', include: [BALANCE], testTimeout: 30_000 } },
			{ test: { name: 'long', include: [LONG], testTimeout: 15 * 60_000 } },
		],
	},
});
