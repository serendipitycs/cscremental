import { describe, expect, it } from 'vitest';
import { BrowserStorage, type KeyValueStore } from './storage.ts';

/** Behaves like localStorage, and can run out of space. */
class FakeStore implements KeyValueStore {
	readonly values = new Map<string, string>();
	capacity = Infinity;

	getItem(key: string) {
		return this.values.get(key) ?? null;
	}
	setItem(key: string, value: string) {
		if (value.length > this.capacity) throw new Error('QuotaExceededError');
		this.values.set(key, value);
	}
	removeItem(key: string) {
		this.values.delete(key);
	}
}

describe('BrowserStorage', () => {
	it('stores the save under one key and clears it', async () => {
		const store = new FakeStore();
		const storage = new BrowserStorage(store);
		await storage.write('first');
		expect([...store.values]).toEqual([['cscremental/save', 'first']]);
		expect(await storage.read()).toBe('first');
		await storage.clear();
		expect(await storage.read()).toBeNull();
	});

	it('keeps the previous save when the browser runs out of space', async () => {
		const store = new FakeStore();
		const storage = new BrowserStorage(store);
		await storage.write('first');
		store.capacity = 5;
		await expect(storage.write('second')).rejects.toThrow('QuotaExceededError');
		expect(await storage.read()).toBe('first');
		await storage.write('third');
		expect(await storage.read()).toBe('third');
	});

	it('refuses to replace or delete a save it has not seen', async () => {
		const store = new FakeStore();
		const [older, newer] = [new BrowserStorage(store), new BrowserStorage(store)];
		await older.write('from the older tab');
		await expect(newer.write('unread')).rejects.toMatchObject({ code: 'conflict' });

		await newer.read();
		await newer.write('from the newer tab');
		await expect(older.write('stale')).rejects.toMatchObject({ code: 'conflict' });
		await expect(older.clear()).rejects.toMatchObject({ code: 'conflict' });
		expect(await newer.read()).toBe('from the newer tab');
	});

	it('keeps backups beside the save, even after clearing it', async () => {
		const store = new FakeStore();
		const storage = new BrowserStorage(store);
		await storage.write('save');
		await storage.writeBackups('backups');
		expect(await storage.read()).toBe('save');
		await storage.clear();
		expect(await new BrowserStorage(store).readBackups()).toBe('backups');
	});

	it('writes again after the browser cleared its data', async () => {
		const store = new FakeStore();
		const storage = new BrowserStorage(store);
		await storage.write('first');
		store.values.clear();
		await storage.write('second');
		expect(await storage.read()).toBe('second');
	});
});
