import { loadContent } from '@cscremental/content/node';
import {
	advance,
	applyCommand,
	createGameState,
	num,
	openGame,
	type GameState,
} from '@cscremental/sim';
import { describe, expect, it } from 'vitest';
import { deserializeGame, loadGame, saveGame, serializeGame } from './save.ts';
import { MemoryStorage } from './storage.ts';

const content = loadContent();

function playedGame(): GameState {
	const base = createGameState('seed');
	let state: GameState = { ...base, run: { ...base.run, cupsWon: 1, money: num('123456.789') } };
	for (const command of [
		{ type: 'buyAimUpgrade', aimUpgradeId: 'hit-pay' },
		{ type: 'buyCases', caseId: 'warmup-case', count: 1 },
		{ type: 'openCases', caseId: 'warmup-case', count: 1 },
	] as const) {
		const result = applyCommand(state, content, command);
		if (!result.ok) throw new Error(result.reason);
		state = result.state;
	}
	return advance(state, content, 77).state;
}

describe('saving and loading', () => {
	it('continues exactly like a game that was never saved', async () => {
		const storage = new MemoryStorage();
		const state = playedGame();
		await saveGame(storage, state, 1000);
		const loaded = await loadGame(storage, 0);
		// Only the aim range and the idle time start over, because they are never saved.
		const reopened = openGame(state.run, state.permanent);
		expect(loaded).toEqual({ state: reopened, savedAt: 1000 });
		expect(advance(loaded!.state, content, 500)).toEqual(advance(reopened, content, 500));
	});

	it('keeps amounts beyond the range of a JavaScript number exactly', async () => {
		const storage = new MemoryStorage();
		const base = playedGame();
		const state = { ...base, run: { ...base.run, money: num('1.1e12345').mul('1.3e678') } };
		await saveGame(storage, state, 0);
		expect((await loadGame(storage, 0))?.state.run).toEqual(state.run);
	});

	it('returns null when there is no save, and after clearing', async () => {
		const storage = new MemoryStorage();
		expect(await loadGame(storage, 0)).toBeNull();
		await saveGame(storage, playedGame(), 0);
		await storage.clear();
		expect(await loadGame(storage, 0)).toBeNull();
	});
});

describe('unusable saves', () => {
	const save = serializeGame(playedGame(), 0);
	const equip = (copyId: number) =>
		save.replace('"sidearm":null', `"sidearm":{"copyId":${copyId},"pinned":false}`);

	const toursWith = (marks: string) =>
		`{"rng":[1,2,3,4],"contracts":[],"swapUsed":false,"seasons":{},"offSeason":{${marks},"weekly":null},"itemChoices":[],"looks":{}}`;

	it('starts from a good save, also with Tours', () => {
		const withTours = save.replace('"tours":null', `"tours":${toursWith('"marks":1')}`);
		expect(deserializeGame(withTours).state.permanent.tours?.offSeason.marks).toBe(1);
	});

	it.each([
		['invalid JSON', '{'],
		['a missing header', '{}'],
		['a missing section', JSON.stringify({ savedAt: 0, run: { version: 1, data: {} } })],
		['a star rating out of range', save.replace('"stars":1', '"stars":6')],
		['a copy without an origin', save.replace('"origin"', '"source"')],
		['a reused copy id', save.replace('"nextCopyId":2', '"nextCopyId":1')],
		[
			'a copy that is equipped twice',
			equip(1).replace('"primary":null', '"primary":{"copyId":1,"pinned":false}'),
		],
		['an equipped copy that is not owned', equip(999)],
		['a wear above 1', save.replace(/"wear":[\d.]+/, '"wear":1.5')],
		['a later wear above 1', save.replace('"laterWears":[]', '"laterWears":[1.5]')],
		['a negative tree level', save.replace('"treeLevels":{}', '"treeLevels":{"a":-1}')],
		['a missing seat', save.replace('"recruits":{"entry":null,', '"recruits":{')],
		['an unknown seat', save.replace('"seat":"leader"', '"seat":"coach"')],
		['an impossible day', save.replace('"latestDay":null', '"latestDay":"2026-02-30"')],
		['an unknown medal', save.replace('"medals":{}', '"medals":{"a":"wood"}')],
		['negative Marks', save.replace('"tours":null', `"tours":${toursWith('"marks":-1')}`)],
		['negative money', save.replace('"money":"', '"money":"-')],
		[
			'six squad recruits',
			save.replace(
				'"squad":null',
				`"squad":{"recruits":[${Array.from({ length: 6 }, (_, index) => `{"aliasId":"alias-${index}","favouriteSlot":"blade","traitId":"closer"}`).join(',')}],"job":"scouting"}`,
			),
		],
		[
			'a squad recruit listed twice',
			save.replace(
				'"squad":null',
				'"squad":{"recruits":[{"aliasId":"alias-1","favouriteSlot":"blade","traitId":"closer"},{"aliasId":"alias-1","favouriteSlot":"gloves","traitId":"closer"}],"job":"scouting"}',
			),
		],
	])('rejects %s', (_, damaged) => {
		expect(damaged).not.toBe(save);
		expect(() => deserializeGame(damaged)).toThrow(expect.objectContaining({ code: 'corrupt' }));
	});

	it.each([
		['version', save.replace('"permanent":{"version":5', '"permanent":{"version":99')],
		['section', save.replace('"savedAt"', '"season":{},"savedAt"')],
	])('refuses a newer %s and leaves the save in storage', async (_, newer) => {
		expect(newer).not.toBe(save);
		const storage = new MemoryStorage(newer);
		await expect(loadGame(storage, 0)).rejects.toMatchObject({ code: 'too-new' });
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
