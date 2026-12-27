import { loadContent } from '@cscremental/content/node';
import { MemoryStorage } from '@cscremental/save';
import { describe, expect, it } from 'vitest';
import { GameSession } from './session.ts';

const content = loadContent();

const open = (storage = new MemoryStorage()) =>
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
});
