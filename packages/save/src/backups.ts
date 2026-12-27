import { z } from 'zod';
import type { SaveStorage } from './storage.ts';

/** A save kept from before the game upgraded it or a restore replaced it. */
export interface Backup {
	/** The versions it was upgraded from, such as "run 1, permanent 1". Null when it was replaced. */
	readonly versions: string | null;
	/** Unix time in milliseconds at which the game wrote the save. */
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
const OFFER_MILLISECONDS = 7 * 24 * 60 * 60 * 1000;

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

/**
 * Whether to offer backups while the game works: for a week after the latest one was made. By then
 * a bad upgrade or restore has shown, and going back would mostly cost progress. A new upgrade
 * offers the older backups again too, because it may repair what an earlier one damaged.
 */
export function areBackupsRecent(backups: readonly Backup[], now: number): boolean {
	return backups.some(({ keptAt }) => now - keptAt < OFFER_MILLISECONDS);
}
