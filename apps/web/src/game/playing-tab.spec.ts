import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayingTab, type PlayingTabOptions } from './playing-tab.ts';

/** For answers that must come. Long enough for a busy machine, and an answer ends the wait early. */
const PATIENT = 20_000;
/** For answers that can't come, because no other tab is playing or it is frozen. */
const BRIEF = 50;
vi.setConfig({ testTimeout: 2 * PATIENT });

type Locks = NonNullable<PlayingTabOptions['locks']>;

/** The parts of the browser's lock manager that PlayingTab uses, for a single lock. */
class FakeLocks {
	#loseLock: ((error: Error) => void) | null = null;

	/** The browser frees the lock when the tab closes. */
	close(): void {
		this.#loseLock?.(new Error('The tab closed'));
		this.#loseLock = null;
	}

	readonly request = async (
		name: string,
		options: LockOptions,
		callback: (lock: Lock | null) => Promise<void> | undefined,
	): Promise<void> => {
		if (this.#loseLock && options.ifAvailable) return callback(null);
		this.#loseLock?.(new Error('The lock was stolen'));
		let loseLock: (error: Error) => void = () => undefined;
		const lost = new Promise<never>((_, reject) => (loseLock = reject));
		this.#loseLock = loseLock;
		try {
			await Promise.race([callback({ name, mode: 'exclusive' }), lost]);
		} finally {
			if (this.#loseLock === loseLock) this.#loseLock = null;
		}
	};
}

const channels: BroadcastChannel[] = [];
afterEach(() => {
	for (const channel of channels.splice(0)) channel.close();
});

type TabOptions = Partial<Omit<PlayingTabOptions, 'channel' | 'locks'>>;

function openTab(locks: Locks | undefined, options: TabOptions = {}) {
	const channel = new BroadcastChannel('playing-tab.spec');
	channels.push(channel);
	const tab = new PlayingTab({
		channel,
		locks,
		onStop: () => Promise.resolve(),
		answerMilliseconds: PATIENT,
		stopMilliseconds: PATIENT,
		...options,
	});
	return { channel, tab };
}

/** Opens a tab and starts it while no other tab is playing. */
async function openFirstTab(locks: Locks | undefined, options: TabOptions = {}) {
	const first = openTab(locks, { answerMilliseconds: BRIEF, ...options });
	expect(await first.tab.tryStart()).toBe(true);
	return first;
}

describe.each([
	{ name: 'with locks', createLocks: () => new FakeLocks() as unknown as Locks },
	{ name: 'without locks, as on plain http', createLocks: () => undefined },
])('PlayingTab $name', ({ createLocks }) => {
	it('lets only the first tab start', async () => {
		const locks = createLocks();
		await openFirstTab(locks);
		expect(await openTab(locks).tab.tryStart()).toBe(false);
	});

	it('waits until the first tab has saved before it takes over', async () => {
		const locks = createLocks();
		const events: string[] = [];
		await openFirstTab(locks, {
			onStop: async () => {
				await new Promise((resolve) => setTimeout(resolve, 10));
				events.push('first saved');
			},
		});
		await openTab(locks).tab.takeOver();
		events.push('second starts');
		expect(events).toEqual(['first saved', 'second starts']);
		expect(await openTab(locks).tab.tryStart()).toBe(false);
	});

	it('can move back to the first tab', async () => {
		const locks = createLocks();
		const stopSecond = vi.fn(() => Promise.resolve());
		const first = await openFirstTab(locks);
		await openTab(locks, { onStop: stopSecond }).tab.takeOver();
		await first.tab.takeOver();
		expect(stopSecond).toHaveBeenCalledOnce();
	});

	it('takes over from a tab that does not answer', async () => {
		const locks = createLocks();
		const frozen = await openFirstTab(locks);
		frozen.channel.close();
		await openTab(locks, { stopMilliseconds: BRIEF }).tab.takeOver();
		expect(await openTab(locks).tab.tryStart()).toBe(false);
	});

	it('takes over at once when the other tab is already closed', async () => {
		const locks = createLocks();
		const first = await openFirstTab(locks);
		first.channel.close();
		if (locks && 'close' in locks) (locks as unknown as FakeLocks).close();
		const started = Date.now();
		await openTab(locks, { answerMilliseconds: BRIEF, stopMilliseconds: PATIENT }).tab.takeOver();
		expect(Date.now() - started).toBeLessThan(500);
		expect(await openTab(locks).tab.tryStart()).toBe(false);
	});
});

it('stops a tab whose lock was taken while it did not answer', async () => {
	const locks = new FakeLocks() as unknown as Locks;
	const stop = vi.fn(() => Promise.resolve());
	const frozen = await openFirstTab(locks, { onStop: stop });
	frozen.channel.close();
	await openTab(locks, { stopMilliseconds: BRIEF }).tab.takeOver();
	await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce(), PATIENT);
});
