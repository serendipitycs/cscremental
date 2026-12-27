import type { GameState } from '@cscremental/sim';
import { z } from 'zod';
import { SaveError } from './errors.ts';
import { decodeSection, encodeSection } from './section.ts';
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

/** Throws a SaveError when any part of the save can't be read. */
export function deserializeGame(text: string): LoadedGame {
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

/** Returns null when there is no save. Never writes, so a save it can't read stays untouched. */
export async function loadGame(storage: SaveStorage): Promise<LoadedGame | null> {
	const text = await storage.read();
	return text === null ? null : deserializeGame(text);
}
