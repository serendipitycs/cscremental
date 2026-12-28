import { SaveError } from './errors.ts';

const PREFIX = 'CSCREMENTAL-SAVE:';
/** 8 hex digits, then a colon. Base64 never contains `:`, so old exports stay readable. */
const CHECKSUM = /^[0-9a-f]{8}:/;

/** Packs a save into text a player can copy. Takes damaged saves too, so they can be rescued. */
export function exportSave(save: string): string {
	const bytes = new TextEncoder().encode(save);
	const payload = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
	return `${PREFIX}${checksum(save)}:${payload}`;
}

/** Unpacks exported text. Pass the result to deserializeGame to check it. */
export function importSave(text: string): string {
	const compact = text.replace(/\s+/g, '');
	if (!compact.startsWith(PREFIX)) {
		throw new SaveError('corrupt', 'This text is not a CSCREMENTAL save.');
	}
	const rest = compact.slice(PREFIX.length);
	const marked = CHECKSUM.test(rest);
	const expected = marked ? rest.slice(0, 8) : null;
	const payload = marked ? rest.slice(9) : rest;
	try {
		const binary = atob(payload);
		const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
		const save = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
		if (expected !== null && checksum(save) !== expected) {
			throw new SaveError('corrupt', 'The save text is incomplete or damaged.');
		}
		return save;
	} catch (error) {
		if (error instanceof SaveError) throw error;
		throw new SaveError('corrupt', 'The save text is incomplete or damaged.');
	}
}

/** FNV-1a of the UTF-8 bytes, as 8 hex digits. Catches a single changed character in an export. */
function checksum(text: string): string {
	let hash = 0x811c9dc5;
	for (const byte of new TextEncoder().encode(text)) {
		hash ^= byte;
		hash = Math.imul(hash, 0x01000193);
	}
	return (hash >>> 0).toString(16).padStart(8, '0');
}
