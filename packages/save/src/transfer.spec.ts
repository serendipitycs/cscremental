import { createGameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { deserializeGame, serializeGame } from './save.ts';
import { exportSave, importSave } from './transfer.ts';

describe('export and import', () => {
	it('restores the same game, even when the text was wrapped', () => {
		const state = createGameState('seed');
		const text = exportSave(serializeGame(state, 5));
		const wrapped = text.replace(/(.{40})/g, '$1\n');
		expect(deserializeGame(importSave(wrapped))).toEqual({ state, savedAt: 5 });
	});

	it('can export a damaged save', () => {
		expect(importSave(exportSave('{broken é'))).toBe('{broken é');
	});

	it('still reads an export from before the checksum', () => {
		const state = createGameState('seed');
		const save = serializeGame(state, 5);
		const bytes = new TextEncoder().encode(save);
		const old = `CSCREMENTAL-SAVE:${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))}`;
		expect(deserializeGame(importSave(old))).toEqual({ state, savedAt: 5 });
	});

	it('rejects a save whose saved time was changed by one character', () => {
		const savedAt = 1_700_000_000_000;
		const save = serializeGame(createGameState('seed'), savedAt);
		const text = exportSave(save);
		const damagedSave = save.replace(`"savedAt":${savedAt}`, `"savedAt":${savedAt + 1}`);
		expect(damagedSave).not.toBe(save);
		const payload = exportSave(damagedSave).slice(exportSave(damagedSave).lastIndexOf(':') + 1);
		const damaged = `${text.slice(0, text.lastIndexOf(':') + 1)}${payload}`;
		expect(() => importSave(damaged)).toThrow(expect.objectContaining({ code: 'corrupt' }));
		expect(deserializeGame(damagedSave).savedAt).toBe(savedAt + 1);
	});

	it.each(['', 'hello', 'CSCREMENTAL-SAVE:###', 'CSCREMENTAL-SAVE:e30x'])('rejects %j', (text) => {
		expect(() => deserializeGame(importSave(text))).toThrow(
			expect.objectContaining({ code: 'corrupt' }),
		);
	});
});
