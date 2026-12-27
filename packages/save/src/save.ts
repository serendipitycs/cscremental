import type { GameState } from '@cscremental/sim';
import { z } from 'zod';
import { addBackup, type Backup } from './backups.ts';
import { SaveError } from './errors.ts';
import { currentVersion, decodeSection, encodeSection, storedVersion } from './section.ts';
import { permanentSection } from './sections/permanent.ts';
import { runSection } from './sections/run.ts';
import type { SaveStorage } from './storage.ts';

export interface LoadedGame {
	readonly state: GameState;
	/** Unix time in milliseconds. */
	readonly savedAt: number;
}

const saveSchema = z.looseObject({
	/** Unix time in milliseconds. */
	savedAt: z.number().nonnegative(),
	run: z.unknown(),
	permanent: z.unknown(),
});

export function serializeGame(state: GameState, savedAt: number): string {
	return JSON.stringify({
		savedAt,
		run: encodeSection(runSection, state.run),
		permanent: encodeSection(permanentSection, state.permanent),
	});
}

function parseSave(text: string) {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		throw new SaveError('corrupt', 'The save text is incomplete or damaged.');
	}
	const result = saveSchema.safeParse(parsed);
	if (!result.success) throw new SaveError('corrupt', 'The save has no valid header.');

	const { savedAt, run, permanent, ...unknown } = result.data;
	// Ignoring a section from a newer game would erase it on the next save.
	if (Object.keys(unknown).length > 0) {
		throw new SaveError(
			'too-new',
			`The save has unknown parts: ${Object.keys(unknown).join(', ')}.`,
		);
	}
	return { savedAt, run, permanent };
}

/** Throws a SaveError when any part of the save can't be read. */
export function deserializeGame(text: string): LoadedGame {
	const { savedAt, run, permanent } = parseSave(text);
	return {
		state: {
			run: decodeSection(runSection, run),
			permanent: decodeSection(permanentSection, permanent),
		},
		savedAt,
	};
}

/** Throws and keeps the stored save when the new one could not be loaded again. */
export async function saveGame(
	storage: SaveStorage,
	state: GameState,
	savedAt: number,
): Promise<void> {
	const text = serializeGame(state, savedAt);
	deserializeGame(text);
	await storage.write(text);
}

/**
 * Returns null when there is no save. Never changes the save, so one it can't read stays untouched.
 * Keeps a backup before it migrates, because the game saves the result as soon as it opens.
 */
export async function loadGame(storage: SaveStorage): Promise<LoadedGame | null> {
	const text = await storage.read();
	if (text === null) return null;
	const backup = backupBeforeMigrating(text);
	if (backup) {
		try {
			await addBackup(storage, backup);
		} catch (error) {
			throw new SaveError(
				'no-backup',
				`The save must be upgraded, but it could not be backed up first: ${String(error)}`,
			);
		}
	}
	return deserializeGame(text);
}

/** Returns null when every section already has the current version. */
function backupBeforeMigrating(text: string): Backup | null {
	const { savedAt, run, permanent } = parseSave(text);
	const versions = { run: storedVersion(run), permanent: storedVersion(permanent) };
	const isOutdated =
		(versions.run ?? Infinity) < currentVersion(runSection) ||
		(versions.permanent ?? Infinity) < currentVersion(permanentSection);
	if (!isOutdated) return null;
	return { versions: `run ${versions.run}, permanent ${versions.permanent}`, savedAt, text };
}

/**
 * Puts a backup back in place of the save, and the next load migrates it again. Throws and changes
 * nothing when the game can't read it. A running game would save over it, so import it there.
 */
export async function restoreBackup(storage: SaveStorage, backup: Backup): Promise<void> {
	deserializeGame(backup.text);
	await storage.write(backup.text);
}
