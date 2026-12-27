import { describe, expect, it } from 'vitest';
import { BrowserStorage, type KeyValueStore, type SerializedSave } from './storage.ts';

/** Behaves like localStorage, and can run out of space. */
class FakeStore implements KeyValueStore {
	readonly values = new Map<string, string>();
	capacity = Infinity;

	getItem(key: string) {
		return this.values.get(key) ?? null;
	}
	setItem(key: string, value: string) {
		const others = [...this.values].filter(([existing]) => existing !== key);
		const used = others.reduce((sum, [, text]) => sum + text.length, 0);
		if (used + value.length > this.capacity) throw new Error('QuotaExceededError');
		this.values.set(key, value);
	}
	removeItem(key: string) {
		this.values.delete(key);
	}
}

describe('BrowserStorage', () => {
	const first: SerializedSave = { run: 'run 1', permanent: 'permanent 1' };

	it('stores each section under its own key and clears both', async () => {
		const store = new FakeStore();
		const storage = new BrowserStorage(store);
		await storage.write(first);
		expect([...store.values.keys()]).toEqual(['cscremental/run', 'cscremental/permanent']);
		expect(await storage.read()).toEqual(first);
		await storage.clear();
		expect(await storage.read()).toEqual({});
	});

	it('keeps the previous save when the browser runs out of space', async () => {
		const store = new FakeStore();
		const storage = new BrowserStorage(store);
		await storage.write(first);
		store.capacity = first.run.length + first.permanent.length;
		await expect(storage.write({ run: 'run 2', permanent: 'permanent 2 grew' })).rejects.toThrow(
			'QuotaExceededError',
		);
		expect(await storage.read()).toEqual(first);
	});
});
