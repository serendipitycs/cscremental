import { loadContent } from '@cscremental/content/node';
import { MemoryStorage } from '@cscremental/save';
import { describe, expect, it } from 'vitest';
import { FastForward } from './fast-forward.ts';
import { GameSession } from './session.ts';

const content = loadContent();

/** Opens a session that already earns passive income, so every step changes its money. */
async function openEarning() {
	const session = await GameSession.open({
		content,
		storage: new MemoryStorage(),
		now: () => 1000,
		createSeed: () => 'seed',
	});
	for (let action = 0; action < 100; action++) session.dispatch({ type: 'manualAction' });
	session.dispatch({ type: 'buyUpgrade', upgradeId: 'placeholder-passive' });
	return session;
}

/** Records the state after every step, which shows both the steps and their order. */
function recordStates(session: GameSession) {
	const states = [session.getSnapshot().state];
	session.subscribe(() => states.push(session.getSnapshot().state));
	return states;
}

describe('FastForward', () => {
	it('runs the same steps in the same order as normal play', async () => {
		const normal = await openEarning();
		const normalStates = recordStates(normal);
		for (let call = 0; call < 700; call++) normal.passTime(100);

		const fast = await openEarning();
		const fastStates = recordStates(fast);
		const fastForward = new FastForward(fast);
		fastForward.setSpeed(10);
		for (let call = 0; call < 10; call++) fastForward.passTime(100);
		fastForward.skip(60);

		expect(normalStates[0]!.run.upgradeLevels).toEqual({ 'placeholder-passive': 1 });
		expect(normalStates).toHaveLength(701);
		expect(fastStates).toEqual(normalStates);
	});

	it('plays at normal speed until told otherwise', async () => {
		const session = await openEarning();
		new FastForward(session).passTime(1000);
		expect(session.getSnapshot().state.run.tick).toBe(10);
	});

	it('skips further than the session catches up at once', async () => {
		const session = await openEarning();
		new FastForward(session).skip(60 * 60);
		expect(session.getSnapshot().state.run.tick).toBe(36_000);
	});

	it('does nothing once another tab plays', async () => {
		const session = await openEarning();
		await session.stop();
		const stopped = session.getSnapshot();
		new FastForward(session).skip(60);
		expect(session.getSnapshot()).toBe(stopped);
	});

	it('rejects partial and zero speeds', async () => {
		const fastForward = new FastForward(await openEarning());
		expect(() => fastForward.setSpeed(0)).toThrow(RangeError);
		expect(() => fastForward.setSpeed(1.5)).toThrow(RangeError);
	});
});
