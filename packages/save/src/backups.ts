import { z } from 'zod';
import type { SaveStorage } from './storage.ts';

/** A save as it was before a newer version of the game changed its shape. */
export interface Backup {
	/** The versions the save was written with, such as "run 1, permanent 1". */
	readonly versions: string;
	/** Unix time in milliseconds at which the game wrote the save. */
	readonly savedAt: number;
	/** The save exactly as it was stored. */
	readonly text: string;
}

const backupsSchema = z.array(
	z.object({ versions: z.string(), savedAt: z.number(), text: z.string() }),
);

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
 * damaged save as soon as a later version migrates it to repair a faulty migration.
 */
export async function addBackup(storage: SaveStorage, backup: Backup): Promise<void> {
	const others = (await listBackups(storage)).filter(
		({ versions }) => versions !== backup.versions,
	);
	await storage.writeBackups(JSON.stringify([...others, backup]));
}
