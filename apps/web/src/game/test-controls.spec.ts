import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** Builds the app in memory and returns the text of every file. */
async function buildApp(mode: 'production' | 'development'): Promise<string> {
	vi.stubEnv('NODE_ENV', mode);
	const result = (await build({
		root: fileURLToPath(new URL('../..', import.meta.url)),
		mode,
		logLevel: 'silent',
		build: { write: false },
	})) as Rolldown.RolldownOutput;
	return result.output
		.map((file) => file.fileName + (file.type === 'chunk' ? file.code : String(file.source)))
		.join('\n');
}

describe('test controls', () => {
	afterEach(() => vi.unstubAllEnvs());

	it('are only in development builds', { timeout: 30_000 }, async () => {
		// Texts from the component, its styles and FastForward, which minifying keeps.
		const traces = ['Test controls', 'test-controls', 'Invalid speed'];
		const development = await buildApp('development');
		const production = await buildApp('production');
		for (const trace of traces) {
			expect(development).toContain(trace);
			expect(production).not.toContain(trace);
		}
	});
});
