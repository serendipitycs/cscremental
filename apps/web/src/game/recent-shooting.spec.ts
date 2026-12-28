import { loadContent } from '@cscremental/content/node';
import { MemoryStorage } from '@cscremental/save';
import { createGameState, incomePerSecond, type GameState } from '@cscremental/sim';
import { sampleContent, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { FastForward } from './fast-forward.ts';
import { expectedIncome } from './recent-shooting.ts';
import { GameSession } from './session.ts';

const firstRun = { content: loadContent(), startFrom: createGameState('seed') };
const smallTeam = { content: sampleContent, startFrom: samples.twoRecruits };

async function openRange({ content, startFrom } = firstRun) {
	const session = await GameSession.open({
		content,
		startFrom,
		storage: new MemoryStorage(),
		now: () => 1000,
		createSeed: () => 'seed',
	});
	const time = new FastForward(session);
	const shoot = (seconds: number) => {
		time.setAutoAim(true);
		time.skip(seconds);
		time.setAutoAim(false);
	};
	const recent = () => session.getSnapshot().recentShooting ?? null;
	const state = () => session.getSnapshot().state;
	const expected = () => expectedIncome(session.getSnapshot(), content).toNumber();
	const idle = () => incomePerSecond(state(), content).team.toNumber();
	return { session, time, shoot, recent, state, expected, idle };
}

const money = (state: GameState) => state.run.money.toNumber();

describe('expectedIncome', () => {
	it('is the income of the team for someone who never shot', async () => {
		const { time, recent, expected, idle } = await openRange(smallTeam);
		time.skip(120);
		expect(recent()).toBeNull();
		expect(expected()).toBe(idle());
		expect(expected()).toBeGreaterThan(0);
	});

	it.each([
		['before the first recruit', firstRun],
		['with a small team', smallTeam],
	])('matches what someone who shoots earns %s', async (_, start) => {
		const { shoot, state, expected } = await openRange(start);
		// Longer than the cup of the small team, whose reward raises income.
		shoot(150);
		const before = money(state());
		const estimate = expected();
		shoot(60);
		const earned = (money(state()) - before) / 60;
		expect(Math.abs(estimate / earned - 1)).toBeLessThan(0.05);
	});

	it('stays steady while someone shoots', async () => {
		const { shoot, expected } = await openRange();
		shoot(60);
		const estimates = [expected()];
		for (let second = 0; second < 60; second++) {
			shoot(1);
			estimates.push(expected());
		}
		const changes = estimates.slice(1).map((value, index) => value / estimates[index]! - 1);
		expect(changes.filter((change) => change !== 0).length).toBeLessThanOrEqual(12);
		expect(Math.max(...changes.map(Math.abs))).toBeLessThan(0.05);
	});

	it('waits for the first reload, so that the first estimate is not too high', async () => {
		const { shoot, recent } = await openRange();
		shoot(9);
		expect(recent()).toBeNull();
		shoot(2);
		const first = recent()!.hitPay.toNumber();
		shoot(60);
		expect(first / recent()!.hitPay.toNumber()).toBeLessThan(1.1);
	});

	it('keeps up when a cup raises team income', async () => {
		const { shoot, state, expected } = await openRange(smallTeam);
		const { cupsWon } = state().run;
		shoot(20);
		for (let second = 0; second < 60; second++) {
			shoot(1);
			const { team, focus } = incomePerSecond(state(), sampleContent);
			expect(expected()).toBeGreaterThan(team.add(focus).toNumber() * 0.95);
		}
		expect(state().run.cupsWon).toBeGreaterThan(cupsWon);
	});

	it('stays readable after the last shot, and then goes back to the idle income', async () => {
		const { time, shoot, recent, expected, idle } = await openRange(smallTeam);
		shoot(120);
		const estimate = expected();
		expect(estimate).toBeGreaterThan(idle());
		time.skip(15);
		// The last shots still count once.
		expect(Math.abs(expected() / estimate - 1)).toBeLessThan(0.01);
		time.skip(6);
		expect(recent()).toBeNull();
		expect(expected()).toBe(idle());
	});

	it('forgets the shooting after subbing out and in another game', async () => {
		const full = { content: sampleContent, startFrom: samples.fullTeam };
		const { session, shoot, recent, expected, idle } = await openRange(full);
		const subIn = () => session.dispatch({ type: 'subIn', seat: 'entry' });
		if (!session.getSnapshot().state.run.player.isIn) expect(subIn().ok).toBe(true);
		shoot(30);
		expect(recent()).not.toBeNull();
		expect(session.dispatch({ type: 'subOut' }).ok).toBe(true);
		expect(recent()).toBeNull();
		expect(expected()).toBe(idle());

		expect(subIn().ok).toBe(true);
		shoot(30);
		expect(recent()).not.toBeNull();
		await session.startOver();
		expect(recent()).toBeNull();
	});
});
