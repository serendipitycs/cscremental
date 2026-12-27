import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { deserializeSection, type Section } from './section.ts';

describe('migrations', () => {
	const section: Section<{ coins: number; gems: number }> = {
		name: 'example',
		migrations: [
			(data) => ({ coins: (data as { gold: number }).gold }),
			(data) => ({ ...(data as { coins: number }), gems: 0 }),
		],
		schema: z.object({ coins: z.number(), gems: z.number() }),
		encode: (value) => value,
	};
	const load = (version: number, data: unknown) =>
		deserializeSection(section, JSON.stringify({ version, savedAt: 0, data })).value;

	it('run in order from the stored version', () => {
		expect(load(1, { gold: 5 })).toEqual({ coins: 5, gems: 0 });
		expect(load(2, { coins: 5 })).toEqual({ coins: 5, gems: 0 });
		expect(load(3, { coins: 5, gems: 2 })).toEqual({ coins: 5, gems: 2 });
	});

	it('report a migration that fails as a damaged save', () => {
		expect(() => load(1, null)).toThrow(expect.objectContaining({ code: 'corrupt' }));
	});
});
