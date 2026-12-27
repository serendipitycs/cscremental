import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Not the port of `npm run preview`, so a preview left running is never tested by mistake.
const url = 'http://127.0.0.1:4183';

export default defineConfig({
	outputDir: './test-results',
	forbidOnly: !!process.env.CI,
	fullyParallel: true,
	// A retry would hide a test or a game that only works sometimes.
	retries: 0,
	reporter: 'list',
	use: { ...devices['Desktop Chrome'], baseURL: url, trace: 'retain-on-failure' },
	webServer: {
		command:
			'npm run build && ' +
			'npm run preview -w @cscremental/web -- --host 127.0.0.1 --port 4183 --strictPort',
		cwd: resolve(import.meta.dirname, '../../..'),
		url,
	},
});
