import { z } from 'zod';
import type { SaveStorage } from './storage.ts';

/** A save kept from before the game upgraded it or a restore replaced it. */
export interface Backup {
	/** The versions it was upgraded from, such as "run 1, permanent 1". Null when it was replaced. */
	readonly versions: string | null;
	/**
	 * Unix time in milliseconds, only to tell backups apart. For an upgraded save it is the time up to
	 * which that was paid, and for a replaced one the time of the replacement. Income continues from the
	 * time inside `text`.
	 */
	readonly savedAt: number;
	/** Unix time in milliseconds at which the backup was made. */
	readonly keptAt: number;
	/** The save exactly as it was. */
	readonly text: string;
}

const backupsSchema = z.array(
	z
		.object({
			versions: z.string().nullable(),
			savedAt: z.number(),
			keptAt: z.number().optional(),
			text: z.string(),
		})
		// The first backups were stored without `keptAt`.
		.transform((backup) => ({ ...backup, keptAt: backup.keptAt ?? backup.savedAt })),
);

const MAX_REPLACED = 5;

/** Oldest first. A damaged list counts as empty, because it must not stop the game. */
export async function listBackups(storage: SaveStorage): Promise<Backup[]> {
	try {
		return backupsSchema.parse(JSON.parse((await storage.readBackups()) ?? '[]'));
	} catch {
		return [];
	}
}

/**
 * Keeps one backup for each combination of versions. A single one would be replaced by the already
 * damaged save as soon as a later version migrates it to repair a faulty migration. Of the replaced
 * saves it keeps the latest few.
 */
export async function addBackup(storage: SaveStorage, backup: Backup): Promise<void> {
	const backups = [
		...(await listBackups(storage)).filter(
			({ versions }) => versions === null || versions !== backup.versions,
		),
		backup,
	];
	const replaced = backups.filter(({ versions }) => versions === null);
	const dropped = new Set(replaced.slice(0, -MAX_REPLACED));
	await storage.writeBackups(JSON.stringify(backups.filter((kept) => !dropped.has(kept))));
}
