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

describe('unusable saves', () => {
	const save = serializeGame(playedGame(), 0);

	it.each([
		['invalid JSON', '{'],
		['a missing header', '{}'],
		['a missing section', JSON.stringify({ savedAt: 0, run: { version: 1, data: {} } })],
		['a star rating out of range', save.replace('"stars":1', '"stars":6')],
		['a copy without an origin', save.replace('"origin"', '"source"')],
		['a reused copy id', save.replace('"nextCopyId":2', '"nextCopyId":1')],
		['a copy that is equipped twice', save.replace('"loadout":[]', '"loadout":[1,1]')],
		['an equipped copy that is not owned', save.replace('"loadout":[]', '"loadout":[999]')],
		['a tree node owned twice', save.replace('"treeNodes":[]', '"treeNodes":["a","a"]')],
		['negative money', save.replace('"money":"', '"money":"-')],
	])('rejects %s', (_, damaged) => {
		expect(damaged).not.toBe(save);
		expect(() => deserializeGame(damaged)).toThrow(expect.objectContaining({ code: 'corrupt' }));
	});

	it.each([
		['version', save.replace('"permanent":{"version":1', '"permanent":{"version":99')],
		['section', save.replace('"savedAt"', '"season":{},"savedAt"')],
	])('refuses a newer %s and leaves the save in storage', async (_, newer) => {
		expect(newer).not.toBe(save);
		const storage = new MemoryStorage(newer);
		await expect(loadGame(storage)).rejects.toMatchObject({ code: 'too-new' });
		expect(await storage.read()).toBe(newer);
	});

	it.each([NaN, -1])('never replace a good save, such as when money is %d', async (money) => {
		const storage = new MemoryStorage(save);
		const state = playedGame();
		const broken = { ...state, run: { ...state.run, money: num(money) } };
		await expect(saveGame(storage, broken, 0)).rejects.toMatchObject({ code: 'corrupt' });
		expect(await storage.read()).toBe(save);
	});
});
