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

	it.each(['', 'hello', 'CSCREMENTAL-SAVE:###', 'CSCREMENTAL-SAVE:e30x'])('rejects %j', (text) => {
		expect(() => deserializeGame(importSave(text))).toThrow(
			expect.objectContaining({ code: 'corrupt' }),
		);
	});
});
