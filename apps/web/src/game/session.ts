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
	type Num,
} from '@cscremental/sim';
import { calendarDay, payUntil, startOfDay } from './paid-until.ts';
import { ShootingMeter, type RecentShooting } from './recent-shooting.ts';

/** What the team earned while the game was closed or the device slept. */
export interface TimeAway {
	readonly awaySeconds: number;
	/** The part of it that was paid for. */
	readonly paidSeconds: number;
	readonly money: Num;
	/** State right after the away pay, so the summary can name what the Coach bought since. */
	readonly since: GameState;
}

export interface Snapshot {
	readonly state: GameState;
	/** Unix time in milliseconds, or null before the first save. */
	readonly savedAt: number | null;
	readonly saveError: string | null;
	/** True once another tab plays. A stopped session never runs or saves again. */
	readonly stopped: boolean;
	/**
	 * Null when there is nothing to tell. Already paid, so showing it changes nothing. Optional, so that
	 * tests of other screens can leave it out.
	 */
	readonly timeAway?: TimeAway | null;
	/** For estimates of income. Null while nobody shoots. Optional for the same reason. */
	readonly recentShooting?: RecentShooting | null;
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
 * Longer gaps, such as a sleeping laptop, count as time away.
 */
const MAX_CATCH_UP_MILLISECONDS = 5 * 60 * 1000;

/** The two clocks of a browser differ by a few milliseconds. More means that one stood still. */
const CLOCK_DIFFERENCE_MILLISECONDS = 1000;

/** Shorter absences, such as a reload, are paid without a summary. */
const MIN_SUMMARY_SECONDS = 60;

/** Connects the simulation to real time and storage. Holds the only mutable game state. */
export class GameSession {
	readonly content: Content;
	readonly #options: SessionOptions;
	readonly #listeners = new Set<() => void>();
	readonly #eventListeners = new Set<(event: GameEvent) => void>();
	readonly #newGameListeners = new Set<() => void>();
	readonly #shooting = new ShootingMeter();
	#snapshot: Snapshot;
	#unspentMilliseconds = 0;
	/**
	 * Unix time in milliseconds up to which this state was paid. Saves store it, so whoever opens the
	 * save next, in this tab or another one, continues from exactly there.
	 */
	#paidUntil: number;
	#today: string;

	private constructor(options: SessionOptions, snapshot: Snapshot, paidUntil: number) {
		this.content = options.content;
		this.#options = options;
		this.#snapshot = snapshot;
		this.#paidUntil = paidUntil;
		this.#today = calendarDay(options.now());
	}

	/**
	 * Throws a SaveError when a save exists but can't be read. Saves at once, so that a tab that kept
	 * running by mistake can no longer save over this one.
	 */
	static async open(options: SessionOptions): Promise<GameSession> {
		const now = options.now();
		const loaded = await loadGame(options.storage, now);
		const first: Snapshot = {
			state: options.startFrom ?? loaded?.state ?? createGameState(options.createSeed()),
			savedAt: loaded?.savedAt ?? null,
			saveError: null,
			stopped: false,
			timeAway: null,
		};
		const session = new GameSession(options, first, loaded?.savedAt ?? now);
		if (!options.startFrom) session.#returnFromAway(now);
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

	/**
	 * For whatever remembers events outside the state. Called when another game replaces this one: an
	 * import, a restored backup or a fresh start. The events of the new game come after it.
	 */
	readonly subscribeToNewGame = (listener: () => void): (() => void) => {
		this.#newGameListeners.add(listener);
		return () => this.#newGameListeners.delete(listener);
	};

	/**
	 * The clock reports all real time here, and `passTime` plays it. After a long gap nothing is played,
	 * because the team was paid for time away instead. `milliseconds` comes from a clock that nobody can
	 * change, but which stands still during sleep in some browsers.
	 */
	takeRealTime(
		milliseconds: number,
		passTime = (played: number): void => this.passTime(played),
	): void {
		if (this.#snapshot.stopped) return;
		const now = this.#options.now();
		const unpaid = now - this.#paidUntil;
		if (unpaid > MAX_CATCH_UP_MILLISECONDS) {
			this.#returnFromAway(now);
			// If another tab took over during the sleep, this save fails and stops the session.
			void this.save();
			return;
		}
		const stoodStill = unpaid - milliseconds > CLOCK_DIFFERENCE_MILLISECONDS;
		const played = Math.min(stoodStill ? unpaid : milliseconds, MAX_CATCH_UP_MILLISECONDS);
		// Moves on even while the clock is behind. Otherwise correcting it would pay this time again.
		this.#paidUntil = payUntil(this.#paidUntil + played, now);
		if (calendarDay(now) === this.#today) {
			passTime(played);
			return;
		}
		// What happened before midnight still counts for the day that ended, and maybe for its season.
		const sinceMidnight = Math.min(now - startOfDay(now), played);
		passTime(played - sinceMidnight);
		this.#enterDay(now);
		passTime(sinceMidnight);
	}

	passTime(milliseconds: number): void {
		if (this.#snapshot.stopped) return;
		this.#unspentMilliseconds += Math.min(Math.max(milliseconds, 0), MAX_CATCH_UP_MILLISECONDS);
		const ticks = Math.floor(this.#unspentMilliseconds / MILLISECONDS_PER_TICK);
		if (ticks === 0) return;
		this.#unspentMilliseconds -= ticks * MILLISECONDS_PER_TICK;
		const { state, events } = advance(this.#snapshot.state, this.content, ticks);
		this.#play(state, events);
	}

	/**
	 * The player scrolled, tapped or pressed a key. Those aren't commands, but they still restart the
	 * wait before the Coach signs. Idle time is never saved.
	 */
	readonly noteActivity = (): void => {
		if (this.#snapshot.stopped) return;
		const { state } = this.#snapshot;
		if (state.session.idleTicks === 0) return;
		this.#update({
			state: { ...state, session: { ...state.session, idleTicks: 0 } },
		});
	};

	/** The result says why nothing happened, or lists the events that the command caused. */
	dispatch(command: Command): CommandResult {
		if (this.#snapshot.stopped) return { ok: false, reason: 'unavailable' };
		const result = applyCommand(this.#snapshot.state, this.content, command);
		if (!result.ok) return result;
		this.#play(result.state, result.events);
		return result;
	}

	/** Reports failures in the snapshot instead of throwing, so the game keeps running. */
	async save(): Promise<void> {
		if (this.#snapshot.stopped) return;
		const savedAt = this.#options.now();
		try {
			await saveGame(this.#options.storage, this.#snapshot.state, this.#paidUntil);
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
		return exportSave(this.#serialize());
	}

	/** Replaces the current game. Throws a SaveError and changes nothing when the text is bad. */
	async importText(text: string): Promise<void> {
		const { state, savedAt } = deserializeGame(importSave(text));
		await this.#replaceGame(state, savedAt);
	}

	/** The backups to offer in the running game. Empty when going back is no longer useful. */
	readonly listBackups = (): Promise<Backup[]> =>
		listRecentBackups(this.#options.storage, this.#options.now());

	/** Keeps the current game as a backup first. Throws and changes nothing when that fails. */
	async restoreBackup(backup: Backup): Promise<void> {
		if (this.#snapshot.stopped) return;
		const { storage, now } = this.#options;
		const { state, savedAt } = deserializeGame(backup.text);
		await restoreBackup(storage, backup, now(), this.#serialize());
		await this.#replaceGame(state, savedAt);
	}

	/** Erases run and permanent progress. */
	async startOver(): Promise<void> {
		await this.#replaceGame(createGameState(this.#options.createSeed()), this.#options.now());
	}

	/** Closes the summary of the time away. */
	readonly dismissTimeAway = (): void => this.#update({ timeAway: null });

	#serialize(): string {
		return serializeGame(this.#snapshot.state, this.#paidUntil);
	}

	/** Continues with another game from now on. The time since it was saved isn't paid. */
	async #replaceGame(state: GameState, paidUntil: number): Promise<void> {
		const now = this.#options.now();
		this.#shooting.clear();
		this.#update({ state, timeAway: null, recentShooting: null });
		for (const listener of this.#newGameListeners) listener();
		this.#paidUntil = payUntil(paidUntil, now);
		this.#enterDay(now);
		await this.save();
	}

	/** Pays for the time since `#paidUntil`, and adds it to a summary that is still open. */
	#returnFromAway(now: number): void {
		const seconds = (now - this.#paidUntil) / 1000;
		this.#paidUntil = payUntil(this.#paidUntil, now);
		this.#today = calendarDay(now);
		const result = this.dispatch({ type: 'returnFromAway', seconds, today: this.#today });
		const paid = result.ok && result.events.find((event) => event.type === 'awayIncomePaid');
		if (!paid || paid.seconds < MIN_SUMMARY_SECONDS) return;
		const { timeAway } = this.#snapshot;
		this.#update({
			timeAway: {
				awaySeconds: paid.awaySeconds + (timeAway?.awaySeconds ?? 0),
				paidSeconds: paid.seconds + (timeAway?.paidSeconds ?? 0),
				money: paid.money.add(timeAway?.money ?? 0),
				since: timeAway?.since ?? this.#snapshot.state,
			},
		});
	}

	#enterDay(now: number): void {
		this.#today = calendarDay(now);
		this.dispatch({ type: 'returnFromAway', seconds: 0, today: this.#today });
	}

	#play(state: GameState, events: readonly GameEvent[]): void {
		this.#shooting.record(this.#snapshot.state, state, events);
		this.#update({ state, recentShooting: this.#shooting.recent });
		for (const event of events) {
			for (const listener of this.#eventListeners) listener(event);
		}
	}

	#update(change: Partial<Snapshot>): void {
		this.#snapshot = { ...this.#snapshot, ...change };
		for (const listener of this.#listeners) listener();
	}
}
