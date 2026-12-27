import { loadContent } from '@cscremental/content/node';
import { advance, applyCommand, createGameState, num, type GameState } from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { deserializeGame, loadGame, saveGame, serializeGame } from './save.ts';
import { MemoryStorage } from './storage.ts';

const content = loadContent();

function playedGame(): GameState {
	const base = createGameState('seed');
	let state: GameState = { ...base, run: { ...base.run, money: num('123456.789') } };
	for (const command of [
		{ type: 'buyUpgrade', upgradeId: 'placeholder-passive' },
		{ type: 'openCase', caseId: 'placeholder-case' },
	] as const) {
		const result = applyCommand(state, content, command);
		if (!result.ok) throw new Error(result.reason);
		state = result.state;
	}
	return advance(state, content, 77);
}

describe('saving and loading', () => {
	it('continues exactly like a game that was never saved', async () => {
		const storage = new MemoryStorage();
		const state = playedGame();
		await saveGame(storage, state, 1000);
		const loaded = await loadGame(storage);
		expect(loaded).toEqual({ state, savedAt: 1000 });
		expect(advance(loaded!.state, content, 500)).toEqual(advance(state, content, 500));
	});

	it('keeps amounts beyond the range of a JavaScript number exactly', async () => {
		const storage = new MemoryStorage();
		const base = playedGame();
		const state = { ...base, run: { ...base.run, money: num('1.1e12345').mul('1.3e678') } };
		await saveGame(storage, state, 0);
		expect((await loadGame(storage))?.state).toEqual(state);
	});

	it('returns null when there is no save, and after clearing', async () => {
		const storage = new MemoryStorage();
		expect(await loadGame(storage)).toBeNull();
		await saveGame(storage, playedGame(), 0);
		await storage.clear();
		expect(await loadGame(storage)).toBeNull();
	});
});

describe('damaged saves', () => {
	const save = serializeGame(playedGame(), 0);

	it.each([
		['invalid JSON', { ...save, run: '{' }],
		['a missing header', { ...save, run: '{}' }],
		['a missing section', { run: save.run }],
		[
			'a star rating out of range',
			{ ...save, permanent: save.permanent.replace('"stars":1', '"stars":6') },
		],
		[
			'a reused copy id',
			{ ...save, permanent: save.permanent.replace('"nextCopyId":2', '"nextCopyId":1') },
		],
		['negative money', { ...save, run: save.run.replace('"money":"', '"money":"-') }],
	])('rejects %s', (_, damaged) => {
		expect(() => deserializeGame(damaged)).toThrow(expect.objectContaining({ code: 'corrupt' }));
	});

	it('refuses a save from a newer game and leaves it in storage', async () => {
		const newer = { ...save, permanent: save.permanent.replace('"version":1', '"version":99') };
		const storage = new MemoryStorage(newer);
		await expect(loadGame(storage)).rejects.toMatchObject({ code: 'too-new' });
		expect(await storage.read()).toEqual(newer);
	});
});
