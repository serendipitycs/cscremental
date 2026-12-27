import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { addBackup, listBackups } from './backups.ts';
import { loadGame, restoreBackup, saveGame, serializeGame } from './save.ts';
import { MemoryStorage } from './storage.ts';

const fixture = (file: string): unknown =>
	JSON.parse(readFileSync(join(import.meta.dirname, '..', 'fixtures', file), 'utf8'));

const oldSave = JSON.stringify({
	savedAt: 1000,
	run: fixture('run-v1.json'),
	permanent: fixture('permanent-v1.json'),
});
const backup = { versions: 'run 1, permanent 1', savedAt: 1000, text: oldSave };

describe('backups', () => {
	it('keep an old save exactly, and restoring it loads the same game again', async () => {
		const storage = new MemoryStorage(oldSave);
		const migrated = await loadGame(storage);
		await saveGame(storage, createGameState('damaged by a faulty migration'), 2000);
		expect(await listBackups(storage)).toEqual([backup]);

		await restoreBackup(storage, backup);
		expect(await storage.read()).toBe(oldSave);
		expect(await loadGame(storage)).toEqual(migrated);
		expect(await listBackups(storage)).toEqual([backup]);
	});

	it('are made before a migration that fails, which leaves the save alone', async () => {
		const broken = oldSave.replace('"rng":[1,2,3,4]', '"rng":[]');
		const storage = new MemoryStorage(broken);
		await expect(loadGame(storage)).rejects.toMatchObject({ code: 'corrupt' });
		expect(await listBackups(storage)).toEqual([{ ...backup, text: broken }]);
		expect(await storage.read()).toBe(broken);
	});

	it('are not made for a save that needs no migration', async () => {
		const current = serializeGame(createGameState('seed'), 0);
		const storage = new MemoryStorage(current);
		await loadGame(storage);
		expect(await storage.readBackups()).toBeNull();
	});

	it('stop the game from opening when they cannot be written', async () => {
		const storage = new MemoryStorage(oldSave);
		storage.writeBackups = () => Promise.reject(new Error('Storage is full'));
		await expect(loadGame(storage)).rejects.toMatchObject({ code: 'no-backup' });
		expect(await storage.read()).toBe(oldSave);
	});

	it('are kept for each combination of versions, and only the latest of each', async () => {
		const storage = new MemoryStorage();
		const later = { ...backup, versions: 'run 2, permanent 2' };
		const newest = { ...backup, savedAt: 3000 };
		for (const added of [backup, later, newest]) await addBackup(storage, added);
		expect(await listBackups(storage)).toEqual([later, newest]);
	});

	it('are not restored when the game cannot read them', async () => {
		const storage = new MemoryStorage(oldSave);
		await expect(restoreBackup(storage, { ...backup, text: '{' })).rejects.toThrow();
		expect(await storage.read()).toBe(oldSave);
	});

	it('count as empty when the list is damaged', async () => {
		const storage = new MemoryStorage(oldSave);
		await storage.writeBackups('{');
		expect(await listBackups(storage)).toEqual([]);
		await loadGame(storage);
		expect(await listBackups(storage)).toEqual([backup]);
	});
});
