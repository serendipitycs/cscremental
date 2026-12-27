import type { Content } from '@cscremental/content';
import {
	deserializeGame,
	exportSave,
	importSave,
	loadGame,
	saveGame,
	serializeGame,
	type SaveStorage,
} from '@cscremental/save';
import {
	advance,
	applyCommand,
	createGameState,
	TICKS_PER_SECOND,
	type Command,
	type GameState,
} from '@cscremental/sim';

export interface Snapshot {
	readonly state: GameState;
	/** Unix time in milliseconds, or null before the first save. */
	readonly savedAt: number | null;
	readonly saveError: string | null;
	/** The item from the last opened case. */
	readonly lastDropId: string | null;
}

export interface SessionOptions {
	readonly content: Content;
	readonly storage: SaveStorage;
	readonly now: () => number;
	readonly createSeed: () => string;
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
	#snapshot: Snapshot;
	#unspentMilliseconds = 0;

	private constructor(options: SessionOptions, snapshot: Snapshot) {
		this.content = options.content;
		this.#options = options;
		this.#snapshot = snapshot;
	}

	/** Throws a SaveError when a save exists but can't be read. */
	static async open(options: SessionOptions): Promise<GameSession> {
		const loaded = await loadGame(options.storage);
		return new GameSession(options, {
			state: loaded?.state ?? createGameState(options.createSeed()),
			savedAt: loaded?.savedAt ?? null,
			saveError: null,
			lastDropId: null,
		});
	}

	readonly getSnapshot = (): Snapshot => this.#snapshot;

	readonly subscribe = (listener: () => void): (() => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	passTime(milliseconds: number): void {
		this.#unspentMilliseconds += Math.min(Math.max(milliseconds, 0), MAX_CATCH_UP_MILLISECONDS);
		const ticks = Math.floor(this.#unspentMilliseconds / MILLISECONDS_PER_TICK);
		if (ticks === 0) return;
		this.#unspentMilliseconds -= ticks * MILLISECONDS_PER_TICK;
		this.#update({ state: advance(this.#snapshot.state, this.content, ticks) });
	}

	dispatch(command: Command): void {
		const result = applyCommand(this.#snapshot.state, this.content, command);
		if (!result.ok) return;
		this.#update({
			state: result.state,
			lastDropId: result.droppedItemId ?? this.#snapshot.lastDropId,
		});
	}

	/** Reports failures in the snapshot instead of throwing, so the game keeps running. */
	async save(): Promise<void> {
		const savedAt = this.#options.now();
		try {
			await saveGame(this.#options.storage, this.#snapshot.state, savedAt);
			this.#update({ savedAt, saveError: null });
		} catch (error) {
			this.#update({ saveError: error instanceof Error ? error.message : String(error) });
		}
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

	/** Erases run and permanent progress. */
	async startOver(): Promise<void> {
		this.#update({ state: createGameState(this.#options.createSeed()), lastDropId: null });
		await this.save();
	}

	#update(change: Partial<Snapshot>): void {
		this.#snapshot = { ...this.#snapshot, ...change };
		for (const listener of this.#listeners) listener();
	}
}
