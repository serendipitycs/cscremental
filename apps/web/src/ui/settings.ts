import { notations, type NotationName } from '@cscremental/format';
import { useSyncExternalStore } from 'react';

/** Belongs to this device, so it stays out of the save and survives "Start over". */
export interface Settings {
	readonly notation: NotationName;
	readonly textSize: 'normal' | 'large';
	/** `system` follows the reduced motion setting of the device. */
	readonly motion: 'system' | 'reduced';
	/** From 0 to 1. Starts at a quarter. */
	readonly volume: number;
}

const DEFAULTS: Settings = {
	notation: 'standard',
	textSize: 'normal',
	motion: 'system',
	volume: 0.25,
};
const OPTIONS: {
	readonly [Key in Exclude<keyof Settings, 'volume'>]: readonly Settings[Key][];
} = {
	notation: Object.keys(notations) as NotationName[],
	textSize: ['normal', 'large'],
	motion: ['system', 'reduced'],
};
const KEY = 'cscremental/settings';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const volumeOf = (value: unknown): number =>
	typeof value === 'number' && Number.isFinite(value)
		? Math.min(1, Math.max(0, value))
		: DEFAULTS.volume;

/** Replaces anything missing or unknown with its default, so old and damaged settings still load. */
export function parseSettings(text: string | null): Settings {
	let stored: Partial<Record<keyof Settings, unknown>> = {};
	try {
		stored = Object(JSON.parse(text ?? '{}')) as typeof stored;
	} catch {
		// Settings are quick to set again, so damaged ones aren't worth an error message.
	}
	const read = <Key extends Exclude<keyof Settings, 'volume'>>(key: Key): Settings[Key] =>
		OPTIONS[key].find((option) => option === stored[key]) ?? DEFAULTS[key];
	return {
		notation: read('notation'),
		textSize: read('textSize'),
		motion: read('motion'),
		volume: volumeOf(stored.volume),
	};
}

/** Works without storage too, but then a change only lasts until the page closes. */
export class SettingsStore {
	readonly #openStore: () => Store;
	readonly #listeners = new Set<() => void>();
	#settings: Settings;

	constructor(openStore: () => Store) {
		this.#openStore = openStore;
		let text: string | null = null;
		try {
			text = openStore().getItem(KEY);
		} catch {
			// The browser blocks storage. The game itself shows a message about that.
		}
		this.#settings = parseSettings(text);
	}

	readonly get = (): Settings => this.#settings;

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	change(change: Partial<Settings>): void {
		this.#settings = parseSettings(JSON.stringify({ ...this.#settings, ...change }));
		try {
			this.#openStore().setItem(KEY, JSON.stringify(this.#settings));
		} catch {
			// Storage is full or blocked, so the change lasts until the page closes.
		}
		for (const listener of this.#listeners) listener();
	}
}

export const settingsStore = new SettingsStore(() => window.localStorage);

export function useSettings(): Settings {
	return useSyncExternalStore(settingsStore.subscribe, settingsStore.get);
}
