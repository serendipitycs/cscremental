import { describe, expect, it } from 'vitest';
import { recruitName } from './alias.ts';
import type { Alias } from './schema.ts';

describe('recruitName', () => {
	const known: Alias = { id: 'alias-001', alias: 'Test_1-', role: 'sniper', tier: 1 };
	const content = { aliases: new Map([[known.id, known]]) };

	it('shows a known alias exactly as written', () => {
		expect(recruitName(content, 'alias-001', 'sniper')).toBe('Test_1-');
	});

	it('shows the same neutral callsign every time for an alias that was removed', () => {
		const name = recruitName(content, 'alias-002', 'sniper');
		expect(name).toMatch(/^Sniper [1-9]\d?$/);
		expect(recruitName(content, 'alias-002', 'sniper')).toBe(name);
		expect(recruitName(content, 'alias-003', 'sniper')).not.toBe(name);
	});
});
