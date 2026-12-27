import type { GameState } from '@cscremental/sim';
import { SaveError } from './errors.ts';
import { deserializeSection, serializeSection } from './section.ts';
import { permanentSection } from './sections/permanent.ts';
import { runSection } from './sections/run.ts';
import type { SaveStorage, SerializedSave } from './storage.ts';

export interface LoadedGame {
	readonly state: GameState;
	/** Unix time in milliseconds. */
	readonly savedAt: number;
}

export function serializeGame(state: GameState, savedAt: number): SerializedSave {
	return {
		run: serializeSection(runSection, state.run, savedAt),
		permanent: serializeSection(permanentSection, state.permanent, savedAt),
	};
}

/** Throws a SaveError when either section can't be read. */
export function deserializeGame(save: Partial<SerializedSave>): LoadedGame {
	if (save.run === undefined || save.permanent === undefined) {
		throw new SaveError('corrupt', 'Half of the save is missing.');
	}
	const run = deserializeSection(runSection, save.run);
	const permanent = deserializeSection(permanentSection, save.permanent);
	return {
		state: { run: run.value, permanent: permanent.value },
		savedAt: Math.max(run.savedAt, permanent.savedAt),
	};
}

export async function saveGame(
	storage: SaveStorage,
	state: GameState,
	savedAt: number,
): Promise<void> {
	await storage.write(serializeGame(state, savedAt));
}

/** Returns null when there is no save. Never writes, so a save it can't read stays untouched. */
export async function loadGame(storage: SaveStorage): Promise<LoadedGame | null> {
	const save = await storage.read();
	if (save.run === undefined && save.permanent === undefined) return null;
	return deserializeGame(save);
}
