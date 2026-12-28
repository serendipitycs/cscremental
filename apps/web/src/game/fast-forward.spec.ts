import { MemoryStorage } from '@cscremental/save';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { FastForward } from './fast-forward.ts';
import { GameSession } from './session.ts';

/** Opens a session with a team that earns, so every step changes its money. */
const openEarning = () =>
	GameSession.open({
		content: sampleContent,
		storage: new MemoryStorage(),
		now: () => 1000,
		createSeed: () => 'seed',
		startFrom: samples.twoRecruits,
	});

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

		expect(normalStates[1]!.run.money.gt(normalStates[0]!.run.money)).toBe(true);
		expect(normalStates).toHaveLength(701);
		expect(fastStates).toEqual(normalStates);
	});

	it('plays at normal speed until told otherwise', async () => {
		const session = await openEarning();
		new FastForward(session).passTime(1000);
		expect(session.getSnapshot().state.run.tick).toBe(samples.twoRecruits.run.tick + 10);
	});

	it('skips further than the session catches up at once', async () => {
		const session = await openEarning();
		new FastForward(session).skip(60 * 60);
		expect(session.getSnapshot().state.run.tick).toBe(samples.twoRecruits.run.tick + 36_000);
	});

	it('shoots by itself only with auto-aim, also in five lanes', async () => {
		for (const mode of ['mouse', 'lanes'] as const) {
			const session = await GameSession.open({
				content: sampleContent,
				storage: new MemoryStorage(),
				now: () => 1000,
				createSeed: () => 'seed',
			});
			session.dispatch({ type: 'setAimMode', mode });
			const fastForward = new FastForward(session);
			const money = () => session.getSnapshot().state.run.money.toNumber();
			fastForward.skip(60);
			expect(money()).toBe(0);
			fastForward.setAutoAim(true);
			fastForward.skip(60);
			// 60 seconds with a shot every 0.7 seconds, less the reloads.
			expect(money()).toBeGreaterThan(50);
		}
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
