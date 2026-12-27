export const SECTION_NAMES = ['run', 'permanent'] as const;

export type SectionName = (typeof SECTION_NAMES)[number];

/** The serialized text of each section. */
export type SerializedSave = Readonly<Record<SectionName, string>>;

/** Where saves live. A cloud save implements this interface and nothing else changes. */
export interface SaveStorage {
	/** Returns the sections that exist, or an empty object when there is no save. */
	read(): Promise<Partial<SerializedSave>>;
	/**
	 * Writes both sections or neither. Opening a case moves value from the run to the permanent
	 * section, so writing only one of them would lose or duplicate items.
	 */
	write(save: SerializedSave): Promise<void>;
	clear(): Promise<void>;
}

export class MemoryStorage implements SaveStorage {
	#save: Partial<SerializedSave>;

	constructor(save: Partial<SerializedSave> = {}) {
		this.#save = save;
	}

	read(): Promise<Partial<SerializedSave>> {
		return Promise.resolve(this.#save);
	}

	write(save: SerializedSave): Promise<void> {
		this.#save = { ...save };
		return Promise.resolve();
	}

	clear(): Promise<void> {
		this.#save = {};
		return Promise.resolve();
	}
}

/** The part of the browser's localStorage that saves need. */
export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Saves to localStorage, one key per section. Every method does its work before it returns, so a
 * write started while the page is closing still lands.
 */
export class BrowserStorage implements SaveStorage {
	readonly #store: KeyValueStore;
	readonly #prefix: string;

	constructor(store: KeyValueStore, prefix = 'cscremental') {
		this.#store = store;
		this.#prefix = prefix;
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async read(): Promise<Partial<SerializedSave>> {
		return this.#readNow();
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async write(save: SerializedSave): Promise<void> {
		const previous = this.#readNow();
		try {
			for (const name of SECTION_NAMES) this.#store.setItem(this.#key(name), save[name]);
		} catch (error) {
			this.#restore(previous);
			throw error;
		}
	}

	// eslint-disable-next-line @typescript-eslint/require-await -- async turns throws into rejections
	async clear(): Promise<void> {
		this.#restore({});
	}

	#key(name: SectionName): string {
		return `${this.#prefix}/${name}`;
	}

	#readNow(): Partial<SerializedSave> {
		const save: Partial<Record<SectionName, string>> = {};
		for (const name of SECTION_NAMES) {
			const text = this.#store.getItem(this.#key(name));
			if (text !== null) save[name] = text;
		}
		return save;
	}

	#restore(save: Partial<SerializedSave>): void {
		// Removing first frees the space that the old values need.
		for (const name of SECTION_NAMES) this.#store.removeItem(this.#key(name));
		for (const name of SECTION_NAMES) {
			const text = save[name];
			if (text !== undefined) this.#store.setItem(this.#key(name), text);
		}
	}
}
