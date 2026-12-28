import { openGame, type GameState } from '@cscremental/sim';
import { z } from 'zod';
import { addBackup, listBackups, type Backup } from './backups.ts';
import { SaveError } from './errors.ts';
import { currentVersion, decodeSection, encodeSection, storedVersion } from './section.ts';
import { permanentSection } from './sections/permanent.ts';
import { runSection } from './sections/run.ts';
import type { SaveStorage } from './storage.ts';

const OFFER_MILLISECONDS = 7 * 24 * 60 * 60 * 1000;

export interface LoadedGame {
	readonly state: GameState;
	/**
	 * Unix time in milliseconds up to which the state was paid, not when it was written. It can be up
	 * to a day ahead of the clock after that was set back. Closed-game income continues from here.
	 */
	readonly savedAt: number;
}

const saveSchema = z.looseObject({
	/** The time up to which the state was paid. See `LoadedGame`. */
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
		state: openGame(decodeSection(runSection, run), decodeSection(permanentSection, permanent)),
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
export async function loadGame(storage: SaveStorage, now: number): Promise<LoadedGame | null> {
	const text = await storage.read();
	if (text === null) return null;
	const backup = backupBeforeMigrating(text, now);
	if (backup) {
		await keepBackup(
			storage,
			backup,
			'The save must be upgraded, but there is no room to back it up',
		);
	}
	return deserializeGame(text);
}

/** Returns null when every section already has the current version. */
function backupBeforeMigrating(text: string, now: number): Backup | null {
	const { savedAt, run, permanent } = parseSave(text);
	const versions = { run: storedVersion(run), permanent: storedVersion(permanent) };
	const isOutdated =
		(versions.run ?? Infinity) < currentVersion(runSection) ||
		(versions.permanent ?? Infinity) < currentVersion(permanentSection);
	if (!isOutdated) return null;
	return {
		versions: `run ${versions.run}, permanent ${versions.permanent}`,
		savedAt,
		keptAt: now,
		text,
	};
}

async function keepBackup(storage: SaveStorage, backup: Backup, problem: string): Promise<void> {
	try {
		await addBackup(storage, backup);
	} catch (error) {
		throw new SaveError('no-backup', `${problem}: ${String(error)}`);
	}
}

/** Every backup that this version of the game can read, oldest first. */
export async function listUsableBackups(storage: SaveStorage): Promise<Backup[]> {
	return (await listBackups(storage)).filter(({ text }) => {
		try {
			deserializeGame(text);
			return true;
		} catch {
			return false;
		}
	});
}

/**
 * The backups to offer while the game works: all usable ones for a week after the latest backup was
 * made, then none. By then a bad upgrade or restore has shown, and going back would mostly cost
 * progress. A new upgrade offers older backups again, because it may repair what an earlier one
 * damaged. A copy that can't be read counts too, because it means that a restore just happened.
 */
export async function listRecentBackups(storage: SaveStorage, now: number): Promise<Backup[]> {
	const isRecent = ({ keptAt }: Backup) => now - keptAt < OFFER_MILLISECONDS;
	return (await listBackups(storage)).some(isRecent) ? listUsableBackups(storage) : [];
}

/**
 * Puts a backup in place of the save, and keeps the replaced save as another backup. Throws and
 * changes nothing when the backup can't be read or there is no room for both.
 *
 * A running game passes its unsaved progress as `current`, and must then continue from the backup.
 */
export async function restoreBackup(
	storage: SaveStorage,
	backup: Backup,
	now: number,
	current?: string,
): Promise<void> {
	deserializeGame(backup.text);
	const replaced = current ?? (await storage.read());
	const backupsBefore = await storage.readBackups();
	if (replaced !== null) {
		await keepBackup(
			storage,
			{ versions: null, savedAt: now, keptAt: now, text: replaced },
			'Nothing was restored, because there is no room to keep the current save',
		);
	}
	try {
		await storage.write(backup.text);
	} catch (error) {
		// The copy would take the room that the current game needs for its next save.
		await storage.writeBackups(backupsBefore ?? '[]');
		throw error;
	}
}
