import { SaveError } from './errors.ts';

/**
 * Where the save lives. A cloud save implements this interface and nothing else changes.
 *
 * The save is one text, so a write replaces all of it or none of it. Opening a case moves value
 * from the run to the permanent section, and saving only one of them would lose or duplicate items.
 */
export interface SaveStorage {
	/** Returns null when there is no save. */
	read(): Promise<string | null>;
	/**
	 * Throws a `conflict` SaveError when the stored save isn't the one that this object last read or
	 * wrote. Without this, a forgotten tab would overwrite newer progress.
	 */
	write(text: string): Promise<void>;
	/** Deletes the save. Throws a `conflict` SaveError in the same case as `write`. */
	clear(): Promise<void>;
	/** Backups live beside the save, so writing or clearing the save leaves them alone. */
	readBackups(): Promise<string | null>;
	writeBackups(text: string): Promise<void>;
}

export class MemoryStorage implements SaveStorage {
	#text: string | null;
	#backups: string | null = null;

	constructor(text: string | null = null) {
		this.#text = text;
	}

	read(): Promise<string | null> {
		return Promise.resolve(this.#text);
	}

	write(text: string): Promise<void> {
		this.#text = text;
		return Promise.resolve();
	}

	clear(): Promise<void> {
		this.#text = null;
		return Promise.resolve();
	}

	readBackups(): Promise<string | null> {
		return Promise.resolve(this.#backups);
	}

	writeBackups(text: string): Promise<void> {
		this.#backups = text;
		return Promise.resolve();
	}
}

/** The part of the browser's localStorage that saves need. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Saves to localStorage. Every method does its work before it returns, so a write started while the
 * page is closing still lands.
 */
export class BrowserStorage implements SaveStorage {
	readonly #store: KeyValueStore;
	readonly #key: string;
	#lastSeen: string | null = null;

	constructor(store: KeyValueStore, key = 'cscremental/save') {
		this.#store = store;
		this.#key = key;
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async read(): Promise<string | null> {
		this.#lastSeen = this.#store.getItem(this.#key);
		return this.#lastSeen;
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async write(text: string): Promise<void> {
		this.#refuseUnseenSave();
		this.#store.setItem(this.#key, text);
		this.#lastSeen = text;
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async clear(): Promise<void> {
		this.#refuseUnseenSave();
		this.#store.removeItem(this.#key);
		this.#lastSeen = null;
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async readBackups(): Promise<string | null> {
		return this.#store.getItem(`${this.#key}-backups`);
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async writeBackups(text: string): Promise<void> {
		this.#store.setItem(`${this.#key}-backups`, text);
	}

	#refuseUnseenSave(): void {
		const stored = this.#store.getItem(this.#key);
		// A missing save is safe to replace, for example after the browser cleared its data.
		if (stored !== null && stored !== this.#lastSeen) {
			throw new SaveError('conflict', 'The stored save was changed by another tab.');
		}
	}
}
