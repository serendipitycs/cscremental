import { z } from 'zod';
import { SaveError } from './errors.ts';
import type { SerializedSave } from './storage.ts';

const PREFIX = 'CSCREMENTAL-SAVE:';

const transferSchema = z.object({
	run: z.string().optional(),
	permanent: z.string().optional(),
});

/** Packs a save into text a player can copy. Takes damaged saves too, so they can be rescued. */
export function exportSave(save: Partial<SerializedSave>): string {
	const bytes = new TextEncoder().encode(JSON.stringify(save));
	return PREFIX + btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

/** Unpacks exported text. Pass the result to deserializeGame to check the sections. */
export function importSave(text: string): Partial<SerializedSave> {
	const compact = text.replace(/\s+/g, '');
	if (!compact.startsWith(PREFIX)) {
		throw new SaveError('corrupt', 'This text is not a CSCREMENTAL save.');
	}
	try {
		const binary = atob(compact.slice(PREFIX.length));
		const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
		return transferSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
	} catch {
		throw new SaveError('corrupt', 'This save text is incomplete or damaged.');
	}
}
