import { loadContent } from '@cscremental/content/node';
import {
	BrowserStorage,
	MemoryStorage,
	saveGame,
	type KeyValueStore,
	type SaveStorage,
} from '@cscremental/save';
import { createGameState, num, openGame, type GameEvent } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { GameSession } from './session.ts';

const content = loadContent();

const open = (storage: SaveStorage = new MemoryStorage()) =>
	GameSession.open({ content, storage, now: () => 1000, createSeed: () => 'seed' });

describe('GameSession', () => {
	it('carries partial ticks over and limits catch-up after a long gap', async () => {
		const session = await open();
		session.passTime(150);
		expect(session.getSnapshot().state.run.tick).toBe(1);
		session.passTime(50);
		expect(session.getSnapshot().state.run.tick).toBe(2);
		session.passTime(24 * 60 * 60 * 1000);
		expect(session.getSnapshot().state.run.tick).toBe(2 + 3000);
	});

	it('reopens where it was saved', async () => {
		const storage = new MemoryStorage();
		const session = await open(storage);
		session.dispatch({ type: 'manualAction' });
		await session.save();
		const reopened = await open(storage);
		expect(reopened.getSnapshot().state).toEqual(session.getSnapshot().state);
	});

	it('returns what a command did, and tells listeners about events', async () => {
		const openCase = { type: 'openCase', caseId: 'warmup-case' } as const;
		const poor = await open();
		expect(poor.dispatch(openCase)).toEqual({ ok: false, reason: 'too-expensive' });

		const storage = new MemoryStorage();
		const { run, permanent } = createGameState('rich');
		await saveGame(storage, openGame({ ...run, money: num('1e6') }, permanent), 0);
		const session = await open(storage);
		const events: GameEvent[] = [];
		const unsubscribe = session.subscribeToEvents((event) => events.push(event));

		const result = session.dispatch(openCase);
		expect(result).toMatchObject({ ok: true, events });
		expect(events).toMatchObject([{ type: 'casesOpened', copies: [{ id: 1 }] }]);
		expect(session.getSnapshot().lastDropId).toMatch(/^launch-/);
		unsubscribe();
		session.dispatch(openCase);
		expect(events).toHaveLength(1);
	});

	it('keeps the current game when an import is bad', async () => {
		const session = await open();
		session.dispatch({ type: 'manualAction' });
		const before = session.getSnapshot();
		await expect(session.importText('nonsense')).rejects.toThrow('not a CSCREMENTAL save');
		expect(session.getSnapshot()).toBe(before);
	});

	it('reports a failed save and keeps running', async () => {
		const storage = new MemoryStorage();
		storage.write = () => Promise.reject(new Error('Storage is full'));
		const session = await open(storage);
		await session.save();
		expect(session.getSnapshot().saveError).toBe('Storage is full');
	});

	it('can still export its progress when the last save before stopping failed', async () => {
		const storage = new MemoryStorage();
		const session = await open(storage);
		storage.write = () => Promise.reject(new Error('Storage is full'));
		session.dispatch({ type: 'manualAction' });
		await session.stop();
		expect(session.getSnapshot()).toMatchObject({ stopped: true, saveError: 'Storage is full' });

		const other = await open();
		await other.importText(session.exportText());
		expect(other.getSnapshot().state).toEqual(session.getSnapshot().state);
	});
});

describe('restoring a backup in a running game', () => {
	const DAY = 24 * 60 * 60 * 1000;

	/** A game with 2 money and a backup of it with 1. */
	async function openWithBackup() {
		let time = 1000;
		const storage = new MemoryStorage();
		const session = await GameSession.open({
			content,
			storage,
			now: () => time,
			createSeed: () => 'seed',
		});
		session.dispatch({ type: 'manualAction' });
		await session.save();
		const text = (await storage.read())!;
		await storage.writeBackups(
			JSON.stringify([{ versions: 'run 1, permanent 1', savedAt: time, keptAt: time, text }]),
		);
		session.dispatch({ type: 'manualAction' });
		return { session, storage, wait: (milliseconds: number) => (time += milliseconds) };
	}
	const moneyIn = (session: GameSession) => session.getSnapshot().state.run.money.toNumber();

	it('keeps progress that was not saved yet, so the restore can be undone', async () => {
		const { session, wait } = await openWithBackup();
		wait(DAY);
		await session.restoreBackup((await session.listBackups())[0]!);
		expect(moneyIn(session)).toBe(1);
		await session.restoreBackup((await session.listBackups())[1]!);
		expect(moneyIn(session)).toBe(2);
	});

	it('is offered for a week, and for another week after a restore', async () => {
		const { session, wait } = await openWithBackup();
		wait(6 * DAY);
		await session.restoreBackup((await session.listBackups())[0]!);
		wait(6 * DAY);
		expect(await session.listBackups()).toHaveLength(2);
		wait(DAY);
		expect(await session.listBackups()).toEqual([]);
	});

	it('changes nothing when there is no room to keep the current game', async () => {
		const { session, storage } = await openWithBackup();
		const [backup] = await session.listBackups();
		storage.writeBackups = () => Promise.reject(new Error('Storage is full'));
		const before = session.getSnapshot();
		await expect(session.restoreBackup(backup!)).rejects.toMatchObject({ code: 'no-backup' });
		expect(session.getSnapshot()).toBe(before);
	});
});

describe('two sessions sharing one store', () => {
	const createStore = (): KeyValueStore => {
		const values = new Map<string, string>();
		return {
			getItem: (key) => values.get(key) ?? null,
			setItem: (key, value) => void values.set(key, value),
			removeItem: (key) => void values.delete(key),
		};
	};

	it('hand over without losing progress', async () => {
		const store = createStore();
		const first = await open(new BrowserStorage(store));
		first.dispatch({ type: 'manualAction' });
		await first.stop();
		const second = await open(new BrowserStorage(store));
		expect(second.getSnapshot().state).toEqual(first.getSnapshot().state);
		expect(first.getSnapshot().stopped).toBe(true);
	});

	it('stop the older one when both run, and keep the progress of the newer one', async () => {
		const store = createStore();
		const older = await open(new BrowserStorage(store));
		older.dispatch({ type: 'manualAction' });
		await older.save();

		const newer = await open(new BrowserStorage(store));
		newer.dispatch({ type: 'manualAction' });
		await newer.save();
		await older.save();
		expect(newer.getSnapshot().stopped).toBe(false);
		expect(older.getSnapshot().stopped).toBe(true);

		const stopped = older.getSnapshot();
		older.dispatch({ type: 'manualAction' });
		older.passTime(1000);
		await older.save();
		expect(older.getSnapshot()).toBe(stopped);

		const reopened = await open(new BrowserStorage(store));
		expect(reopened.getSnapshot().state).toEqual(newer.getSnapshot().state);
		expect(reopened.getSnapshot().state.run.money.toNumber()).toBe(2);
	});

	it('never overwrites a save from a newer version of the game', async () => {
		const store = createStore();
		const session = await open(new BrowserStorage(store));
		const current = store.getItem('cscremental/save')!;
		const newer = current.replaceAll(/"version":\d+/g, '"version":99');
		store.setItem('cscremental/save', newer);
		await session.save();
		expect(store.getItem('cscremental/save')).toBe(newer);
		expect(session.getSnapshot().stopped).toBe(true);
	});
});
