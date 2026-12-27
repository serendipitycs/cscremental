import { SaveError } from './errors.ts';

const PREFIX = 'CSCREMENTAL-SAVE:';

/** Packs a save into text a player can copy. Takes damaged saves too, so they can be rescued. */
export function exportSave(save: string): string {
	const bytes = new TextEncoder().encode(save);
	return PREFIX + btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}

/** Unpacks exported text. Pass the result to deserializeGame to check it. */
export function importSave(text: string): string {
	const compact = text.replace(/\s+/g, '');
	if (!compact.startsWith(PREFIX)) {
		throw new SaveError('corrupt', 'This text is not a CSCREMENTAL save.');
	}
	try {
		const binary = atob(compact.slice(PREFIX.length));
		const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
		return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		throw new SaveError('corrupt', 'The save text is incomplete or damaged.');
	}
}
