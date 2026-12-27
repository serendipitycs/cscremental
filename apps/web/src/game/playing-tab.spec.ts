import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayingTab, type PlayingTabOptions } from './playing-tab.ts';

type Locks = NonNullable<PlayingTabOptions['locks']>;

/** The parts of the browser's lock manager that PlayingTab uses, for a single lock. */
class FakeLocks {
	#loseLock: ((error: Error) => void) | null = null;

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

function openTab(locks: Locks | undefined, onStop = () => Promise.resolve()) {
	const channel = new BroadcastChannel('playing-tab.spec');
	channels.push(channel);
	const timing = { answerMilliseconds: 50, stopMilliseconds: 50 };
	return { channel, tab: new PlayingTab({ channel, locks, onStop, ...timing }) };
}

describe.each([
	{ name: 'with locks', createLocks: () => new FakeLocks() as unknown as Locks },
	{ name: 'without locks, as on plain http', createLocks: () => undefined },
])('PlayingTab $name', ({ createLocks }) => {
	it('lets only the first tab start', async () => {
		const locks = createLocks();
		expect(await openTab(locks).tab.tryStart()).toBe(true);
		expect(await openTab(locks).tab.tryStart()).toBe(false);
	});

	it('waits until the first tab has saved before it takes over', async () => {
		const locks = createLocks();
		const events: string[] = [];
		const first = openTab(locks, async () => {
			await new Promise((resolve) => setTimeout(resolve, 10));
			events.push('first saved');
		});
		const second = openTab(locks);
		await first.tab.tryStart();
		await second.tab.takeOver();
		events.push('second starts');
		expect(events).toEqual(['first saved', 'second starts']);
		expect(await openTab(locks).tab.tryStart()).toBe(false);
	});

	it('can move back to the first tab', async () => {
		const locks = createLocks();
		const stopSecond = vi.fn(() => Promise.resolve());
		const first = openTab(locks);
		const second = openTab(locks, stopSecond);
		await first.tab.tryStart();
		await second.tab.takeOver();
		await first.tab.takeOver();
		expect(stopSecond).toHaveBeenCalledOnce();
	});

	it('takes over from a tab that does not answer', async () => {
		const locks = createLocks();
		const frozen = openTab(locks);
		await frozen.tab.tryStart();
		frozen.channel.close();
		const second = openTab(locks);
		await second.tab.takeOver();
		expect(await openTab(locks).tab.tryStart()).toBe(false);
	});
});

it('stops a tab whose lock was taken while it did not answer', async () => {
	const locks = new FakeLocks() as unknown as Locks;
	const stop = vi.fn(() => Promise.resolve());
	const frozen = openTab(locks, stop);
	await frozen.tab.tryStart();
	frozen.channel.close();
	await openTab(locks).tab.takeOver();
	await vi.waitFor(() => expect(stop).toHaveBeenCalledOnce());
});
