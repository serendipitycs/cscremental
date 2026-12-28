import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deserializeGame, listUsableBackups, loadGame, saveGame, serializeGame } from './save.ts';
import { currentVersion, decodeSection, type Section } from './section.ts';
import { permanentSection } from './sections/permanent.ts';
import { runSection } from './sections/run.ts';
import { MemoryStorage } from './storage.ts';
import { exportSave, importSave } from './transfer.ts';

const read = (file: string) =>
	readFileSync(join(import.meta.dirname, '..', 'fixtures', file), 'utf8');

interface Stored {
	readonly savedAt: number;
	readonly run: { readonly version: number; readonly data: object };
	readonly permanent: { readonly version: number; readonly data: object };
}
const parse = (text: string) => JSON.parse(text) as Stored;

const SAVED_AT = 1_798_434_000_000;
const saveOf = (run: number, permanent: number) =>
	JSON.stringify({
		savedAt: SAVED_AT,
		run: JSON.parse(read(`run-v${run}.json`)) as unknown,
		permanent: JSON.parse(read(`permanent-v${permanent}.json`)) as unknown,
	});

/** Late in the game, exported by the last version of the game before run 3 and permanent 4. */
const lateExport = read('export-run-v2-permanent-v3.txt');

/** Exports had no checksum at first. */
const plainExport = (save: string) =>
	`CSCREMENTAL-SAVE:${Buffer.from(save, 'utf8').toString('base64')}`;

describe.each([
	{ versions: 'run 1, permanent 1', text: saveOf(1, 1) },
	{ versions: 'run 2, permanent 2', text: saveOf(2, 2) },
	{ versions: 'run 2, permanent 3', text: saveOf(2, 3) },
	{ versions: 'run 2, permanent 3', text: importSave(lateExport) },
])('a save with $versions', ({ versions, text }) => {
	it('is backed up exactly as it was, and then opens the same way every time', async () => {
		const storage = new MemoryStorage(text);
		const opened = await loadGame(storage, SAVED_AT + 5);
		expect(await listUsableBackups(storage)).toEqual([
			{ versions, savedAt: SAVED_AT, keptAt: SAVED_AT + 5, text },
		]);
		expect(await storage.read()).toBe(text);

		await saveGame(storage, opened!.state, opened!.savedAt);
		expect(await loadGame(storage, SAVED_AT + 10)).toEqual(opened);
		expect(await listUsableBackups(storage)).toHaveLength(1);
	});

	it.each([
		['with', exportSave],
		['without', plainExport],
	])('opens the same from an export %s the current format', (_, pack) => {
		expect(deserializeGame(importSave(pack(text)))).toEqual(deserializeGame(text));
	});
});

it.each([
	['the fixtures', saveOf(2, 3)],
	['an export', importSave(lateExport)],
])('keeps every stored value of the previous version: %s', (_, text) => {
	const before = parse(text);
	const { state, savedAt } = deserializeGame(text);
	const after = parse(serializeGame(state, savedAt));
	expect(after.savedAt).toBe(before.savedAt);
	for (const name of ['run', 'permanent'] as const) {
		const kept = Object.keys(before[name].data);
		const values = Object.entries(after[name].data).filter(([field]) => kept.includes(field));
		expect(Object.fromEntries(values)).toEqual(before[name].data);
	}
});

it('is refused by the previous version of the game', () => {
	const { run, permanent } = parse(saveOf(3, 4));
	const previous = <T>(section: Section<T>): Section<T> => ({
		...section,
		migrations: section.migrations.slice(0, -1),
	});
	const tooNew = expect.objectContaining({ code: 'too-new' }) as unknown;
	expect([currentVersion(runSection), currentVersion(permanentSection)]).toEqual([3, 4]);
	expect(() => decodeSection(previous(runSection), run)).toThrow(tooNew);
	expect(() => decodeSection(previous(permanentSection), permanent)).toThrow(tooNew);
});
