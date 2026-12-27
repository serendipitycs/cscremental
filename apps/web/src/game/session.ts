import type { Content } from '@cscremental/content';
import {
	deserializeGame,
	exportSave,
	importSave,
	listRecentBackups,
	loadGame,
	restoreBackup,
	SaveError,
	saveGame,
	serializeGame,
	type Backup,
	type SaveStorage,
} from '@cscremental/save';
import {
	advance,
	applyCommand,
	createGameState,
	TICKS_PER_SECOND,
	type Command,
	type CommandResult,
	type GameEvent,
	type GameState,
} from '@cscremental/sim';

export interface Snapshot {
	readonly state: GameState;
	/** Unix time in milliseconds, or null before the first save. */
	readonly savedAt: number | null;
	readonly saveError: string | null;
	/** True once another tab plays. A stopped session never runs or saves again. */
	readonly stopped: boolean;
	/** The item from the last opened case. */
	readonly lastDropId: string | null;
}

export interface SessionOptions {
	readonly content: Content;
	readonly storage: SaveStorage;
	readonly now: () => number;
	readonly createSeed: () => string;
	/** Used instead of the save, for sample states. */
	readonly startFrom?: GameState;
}

const MILLISECONDS_PER_TICK = 1000 / TICKS_PER_SECOND;

/**
 * Browsers slow timers in background tabs to about one a minute, and those ticks are caught up.
 * Longer gaps, such as a sleeping laptop, count as time away, which earns nothing yet.
 */
const MAX_CATCH_UP_MILLISECONDS = 5 * 60 * 1000;

/** Connects the simulation to real time and storage. Holds the only mutable game state. */
export class GameSession {
	readonly content: Content;
	readonly #options: SessionOptions;
	readonly #listeners = new Set<() => void>();
	readonly #eventListeners = new Set<(event: GameEvent) => void>();
	#snapshot: Snapshot;
	#unspentMilliseconds = 0;

	private constructor(options: SessionOptions, snapshot: Snapshot) {
		this.content = options.content;
		this.#options = options;
		this.#snapshot = snapshot;
	}

	/**
	 * Throws a SaveError when a save exists but can't be read. Saves at once, so that a tab that kept
	 * running by mistake can no longer save over this one.
	 */
	static async open(options: SessionOptions): Promise<GameSession> {
		const loaded = await loadGame(options.storage, options.now());
		const session = new GameSession(options, {
			state: options.startFrom ?? loaded?.state ?? createGameState(options.createSeed()),
			savedAt: loaded?.savedAt ?? null,
			saveError: null,
			stopped: false,
			lastDropId: null,
		});
		await session.save();
		return session;
	}

	readonly getSnapshot = (): Snapshot => this.#snapshot;

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	/** For things that happen by themselves, such as a cup won. They arrive after the new state. */
	readonly subscribeToEvents = (listener: (event: GameEvent) => void): (() => void) => {
		this.#eventListeners.add(listener);
		return () => this.#eventListeners.delete(listener);
	};

	passTime(milliseconds: number): void {
		if (this.#snapshot.stopped) return;
		this.#unspentMilliseconds += Math.min(Math.max(milliseconds, 0), MAX_CATCH_UP_MILLISECONDS);
		const ticks = Math.floor(this.#unspentMilliseconds / MILLISECONDS_PER_TICK);
		if (ticks === 0) return;
		this.#unspentMilliseconds -= ticks * MILLISECONDS_PER_TICK;
		const { state, events } = advance(this.#snapshot.state, this.content, ticks);
		this.#update({ state });
		this.#tell(events);
	}

	/** The result says why nothing happened, or lists the events that the command caused. */
	dispatch(command: Command): CommandResult {
		if (this.#snapshot.stopped) return { ok: false, reason: 'unavailable' };
		const result = applyCommand(this.#snapshot.state, this.content, command);
		if (!result.ok) return result;
		this.#update({ state: result.state });
		this.#tell(result.events);
		return result;
	}

	/** Reports failures in the snapshot instead of throwing, so the game keeps running. */
	async save(): Promise<void> {
		if (this.#snapshot.stopped) return;
		const savedAt = this.#options.now();
		try {
			await saveGame(this.#options.storage, this.#snapshot.state, savedAt);
			this.#update({ savedAt, saveError: null });
		} catch (error) {
			if (error instanceof SaveError && error.code === 'conflict') {
				this.#update({ stopped: true });
				return;
			}
			this.#update({ saveError: error instanceof Error ? error.message : String(error) });
		}
	}

	/**
	 * Saves for the last time, because another tab takes over. It stops even when saving fails, but
	 * keeps `saveError`, and `exportText` still returns the unsaved progress.
	 */
	async stop(): Promise<void> {
		await this.save();
		this.#update({ stopped: true });
	}

	exportText(): string {
		return exportSave(serializeGame(this.#snapshot.state, this.#options.now()));
	}

	/** Replaces the current game. Throws a SaveError and changes nothing when the text is bad. */
	async importText(text: string): Promise<void> {
		const { state } = deserializeGame(importSave(text));
		this.#update({ state, lastDropId: null });
		await this.save();
	}

	/** The backups to offer in the running game. Empty when going back is no longer useful. */
	readonly listBackups = (): Promise<Backup[]> =>
		listRecentBackups(this.#options.storage, this.#options.now());

	/** Keeps the current game as a backup first. Throws and changes nothing when that fails. */
	async restoreBackup(backup: Backup): Promise<void> {
		if (this.#snapshot.stopped) return;
		const { storage, now } = this.#options;
		const { state } = deserializeGame(backup.text);
		await restoreBackup(storage, backup, now(), serializeGame(this.#snapshot.state, now()));
		this.#update({ state, lastDropId: null });
		await this.save();
	}

	/** Erases run and permanent progress. */
	async startOver(): Promise<void> {
		this.#update({ state: createGameState(this.#options.createSeed()), lastDropId: null });
		await this.save();
	}

	#tell(events: readonly GameEvent[]): void {
		for (const event of events) {
			if (event.type === 'casesOpened') {
				this.#update({ lastDropId: event.copies.at(-1)?.itemId ?? null });
			}
			for (const listener of this.#eventListeners) listener(event);
		}
	}

	#update(change: Partial<Snapshot>): void {
		this.#snapshot = { ...this.#snapshot, ...change };
		for (const listener of this.#listeners) listener();
	}
}
