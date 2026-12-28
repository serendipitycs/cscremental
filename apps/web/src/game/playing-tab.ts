type Message = 'is-anyone-playing' | 'playing' | 'please-stop' | 'stopped';

export interface PlayingTabOptions {
	/** Reaches the other tabs. */
	readonly channel: BroadcastChannel;
	/** Browsers leave this out on plain http, such as a phone opening the development server. */
	readonly locks: Pick<LockManager, 'request'> | undefined;
	/** Saves and stops the game, because another tab takes over. */
	readonly onStop: () => Promise<void>;
	readonly answerMilliseconds?: number;
	readonly stopMilliseconds?: number;
}

const LOCK_NAME = 'cscremental/playing';

/**
 * Lets one tab play at a time. A lock tells whether another tab is playing. Without locks, tabs ask
 * each other, and a tab that doesn't answer in time counts as gone. That can let two tabs play, so
 * SaveStorage also refuses to overwrite a save that the tab hasn't seen.
 */
export class PlayingTab {
	readonly #options: PlayingTabOptions;
	#playing = false;
	#releaseLock: () => void = () => undefined;

	constructor(options: PlayingTabOptions) {
		this.#options = options;
		options.channel.addEventListener('message', ({ data }: MessageEvent<Message>) => {
			if (!this.#playing) return;
			if (data === 'is-anyone-playing') this.#send('playing');
			if (data === 'please-stop') void this.#stop().then(() => this.#send('stopped'));
		});
	}

	/** Starts playing unless another tab already is. Returns whether this tab may play. */
	async tryStart(): Promise<boolean> {
		this.#playing = this.#options.locks
			? await this.#requestLock({ ifAvailable: true })
			: !(await this.#ask('is-anyone-playing', 'playing', this.#options.answerMilliseconds ?? 300));
		return this.#playing;
	}

	/** Makes the playing tab save and stop, then starts here, even when that tab doesn't answer. */
	async takeOver(): Promise<void> {
		// A closed tab has already freed the lock, so there is nobody to wait for.
		if (this.#options.locks) {
			if (await this.#requestLock({ ifAvailable: true })) {
				this.#playing = true;
				return;
			}
		} else if (
			!(await this.#ask('is-anyone-playing', 'playing', this.#options.answerMilliseconds ?? 300))
		) {
			this.#playing = true;
			return;
		}
		await this.#ask('please-stop', 'stopped', this.#options.stopMilliseconds ?? 2000);
		if (this.#options.locks) await this.#requestLock({ steal: true });
		this.#playing = true;
	}

	async #stop(): Promise<void> {
		if (!this.#playing) return;
		this.#playing = false;
		await this.#options.onStop();
		this.#releaseLock();
	}

	/** Resolves once the lock is held or refused. The browser frees it when the tab closes. */
	#requestLock(options: LockOptions): Promise<boolean> {
		return new Promise((resolve, reject) => {
			const holding = this.#options.locks!.request(LOCK_NAME, options, (lock) => {
				resolve(lock !== null);
				if (lock === null) return undefined;
				return new Promise<void>((release) => {
					this.#releaseLock = release;
				});
			});
			holding.catch((error: unknown) => {
				// Another tab took the lock, because this one was too slow to answer.
				if (this.#playing) void this.#stop();
				else reject(error instanceof Error ? error : new Error(String(error)));
			});
		});
	}

	#send(message: Message): void {
		this.#options.channel.postMessage(message);
	}

	/** Returns whether the answer came in time. */
	#ask(question: Message, answer: Message, milliseconds: number): Promise<boolean> {
		const { channel } = this.#options;
		return new Promise((resolve) => {
			const finish = (answered: boolean) => {
				clearTimeout(timeout);
				channel.removeEventListener('message', listen);
				resolve(answered);
			};
			const listen = ({ data }: MessageEvent<Message>) => {
				if (data === answer) finish(true);
			};
			const timeout = setTimeout(() => finish(false), milliseconds);
			channel.addEventListener('message', listen);
			this.#send(question);
		});
	}
}
