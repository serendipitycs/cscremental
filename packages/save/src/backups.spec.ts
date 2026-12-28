import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { addBackup, listBackups } from './backups.ts';
import {
	listRecentBackups,
	listUsableBackups,
	loadGame,
	restoreBackup,
	saveGame,
	serializeGame,
} from './save.ts';
import { MemoryStorage } from './storage.ts';

const fixture = (file: string): unknown =>
	JSON.parse(readFileSync(join(import.meta.dirname, '..', 'fixtures', file), 'utf8'));

const oldSave = JSON.stringify({
	savedAt: 1000,
	run: fixture('run-v1.json'),
	permanent: fixture('permanent-v1.json'),
});
const backup = { versions: 'run 1, permanent 1', savedAt: 1000, keptAt: 1500, text: oldSave };
const currentSave = serializeGame(createGameState('current'), 2000);
const replaced = (text: string, now: number) => ({
	versions: null,
	savedAt: now,
	keptAt: now,
	text,
});

describe('backups', () => {
	it('keep an old save exactly, and restoring it loads the same game again', async () => {
		const storage = new MemoryStorage(oldSave);
		const migrated = await loadGame(storage, 1500);
		await saveGame(storage, createGameState('damaged by a faulty migration'), 2000);
		expect(await listBackups(storage)).toEqual([backup]);

		await restoreBackup(storage, backup, 3000);
		expect(await storage.read()).toBe(oldSave);
		expect(await loadGame(storage, 1500)).toEqual(migrated);
	});

	it('keep a version 2 save with waiting spares, which loads the same after a restore', async () => {
		const permanent = JSON.stringify(fixture('permanent-v2.json'));
		const text = JSON.stringify({
			savedAt: 1000,
			run: fixture('run-v2.json'),
			permanent: JSON.parse(permanent.replace('"count":29', '"count":75')) as unknown,
		});
		const storage = new MemoryStorage(text);
		const migrated = await loadGame(storage, 1500);
		const { blue } = migrated!.state.permanent.spares;
		expect(blue).toEqual({ count: 75, bestWear: 0.01, laterWears: [1, 1] });
		const [kept] = await listUsableBackups(storage);
		expect(kept).toMatchObject({ versions: 'run 2, permanent 2', text });

		await saveGame(storage, migrated!.state, 2000);
		expect((await loadGame(storage, 2500))!.state).toEqual(migrated!.state);
		await restoreBackup(storage, kept!, 3000);
		expect(await loadGame(storage, 3500)).toEqual(migrated);
	});

	it('are made before a migration that fails, which leaves the save alone', async () => {
		const broken = oldSave.replace('"rng":[1,2,3,4]', '"rng":[]');
		const storage = new MemoryStorage(broken);
		await expect(loadGame(storage, 1500)).rejects.toMatchObject({ code: 'corrupt' });
		expect(await listBackups(storage)).toEqual([{ ...backup, text: broken }]);
		expect(await listUsableBackups(storage)).toEqual([]);
		expect(await storage.read()).toBe(broken);
	});

	it('are not made for a save that needs no migration', async () => {
		const storage = new MemoryStorage(currentSave);
		await loadGame(storage, 0);
		expect(await storage.readBackups()).toBeNull();
	});

	it('stop the game from opening when they cannot be written', async () => {
		const storage = new MemoryStorage(oldSave);
		storage.writeBackups = () => Promise.reject(new Error('Storage is full'));
		await expect(loadGame(storage, 0)).rejects.toMatchObject({ code: 'no-backup' });
		expect(await storage.read()).toBe(oldSave);
	});

	it('are kept for each combination of versions, and only the latest of each', async () => {
		const storage = new MemoryStorage();
		const later = { ...backup, versions: 'run 2, permanent 2' };
		const newest = { ...backup, savedAt: 3000 };
		for (const added of [backup, later, newest]) await addBackup(storage, added);
		expect(await listBackups(storage)).toEqual([later, newest]);
	});

	it('still load when they were stored without the time they were made', async () => {
		const storage = new MemoryStorage();
		const { versions, savedAt, text } = backup;
		await storage.writeBackups(JSON.stringify([{ versions, savedAt, text }]));
		expect(await listBackups(storage)).toEqual([{ ...backup, keptAt: savedAt }]);
	});

	it('count as empty when the list is damaged', async () => {
		const storage = new MemoryStorage(oldSave);
		await storage.writeBackups('{');
		expect(await listBackups(storage)).toEqual([]);
		await loadGame(storage, 1500);
		expect(await listBackups(storage)).toEqual([backup]);
	});

	it('are offered for a week after the latest one, even when that one cannot be read', async () => {
		const week = 7 * 24 * 60 * 60 * 1000;
		const storage = new MemoryStorage();
		expect(await listRecentBackups(storage, 0)).toEqual([]);
		await addBackup(storage, backup);
		await addBackup(storage, replaced('{', 5000));
		expect(await listRecentBackups(storage, 5000 + week - 1)).toEqual([backup]);
		expect(await listRecentBackups(storage, 5000 + week)).toEqual([]);
		expect(await listUsableBackups(storage)).toEqual([backup]);
	});
});

describe('restoring a backup', () => {
	it('keeps the replaced save, so it can be undone', async () => {
		const storage = new MemoryStorage(currentSave);
		await addBackup(storage, backup);
		await restoreBackup(storage, backup, 3000);
		expect(await listBackups(storage)).toEqual([backup, replaced(currentSave, 3000)]);

		await restoreBackup(storage, replaced(currentSave, 3000), 4000);
		expect(await storage.read()).toBe(currentSave);
	});

	it('keeps a save that the game cannot read, but does not offer it', async () => {
		const storage = new MemoryStorage('{');
		await addBackup(storage, backup);
		await restoreBackup(storage, backup, 3000);
		expect(await listBackups(storage)).toEqual([backup, replaced('{', 3000)]);
		expect(await listUsableBackups(storage)).toEqual([backup]);
	});

	it('keeps the five latest replaced saves and every upgraded one', async () => {
		const storage = new MemoryStorage(currentSave);
		await addBackup(storage, backup);
		for (let now = 1; now <= 7; now++) await restoreBackup(storage, backup, now);
		const kept = await listBackups(storage);
		expect(kept.map(({ keptAt }) => keptAt)).toEqual([backup.keptAt, 3, 4, 5, 6, 7]);
	});

	it('changes nothing when the backup cannot be read', async () => {
		const storage = new MemoryStorage(currentSave);
		await expect(restoreBackup(storage, { ...backup, text: '{' }, 0)).rejects.toThrow();
		expect(await storage.read()).toBe(currentSave);
		expect(await storage.readBackups()).toBeNull();
	});

	it('changes nothing when there is no room to keep the current save', async () => {
		const storage = new MemoryStorage(currentSave);
		storage.writeBackups = () => Promise.reject(new Error('Storage is full'));
		await expect(restoreBackup(storage, backup, 0)).rejects.toMatchObject({ code: 'no-backup' });
		expect(await storage.read()).toBe(currentSave);
	});

	it('removes the copy again when the backup itself cannot be written', async () => {
		const storage = new MemoryStorage(currentSave);
		await addBackup(storage, backup);
		storage.write = () => Promise.reject(new Error('Storage is full'));
		await expect(restoreBackup(storage, backup, 3000)).rejects.toThrow('Storage is full');
		expect(await storage.read()).toBe(currentSave);
		expect(await listBackups(storage)).toEqual([backup]);
	});
});
