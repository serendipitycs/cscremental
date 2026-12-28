import { formatMultiplier, notations } from '@cscremental/format';
import { advance, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { cupRewards, cupWonNews } from './cup-text.ts';

const multiplier = (value: Parameters<typeof formatMultiplier>[0]) =>
	formatMultiplier(value, notations.standard);

describe('cupRewards', () => {
	it('still names the first-run cup rewards', () => {
		expect(cupRewards(samples.readyToAscend, content, 'championship', multiplier, 1)).toContain(
			'Lets you ascend',
		);
		expect(cupRewards(samples.twoRecruits, content, 'duo-cup', multiplier, 1)).toEqual(
			expect.arrayContaining(['×1.5 team income', 'Free box']),
		);
	});

	it('shows what a circuit cup after the Championship brings', () => {
		const rewards = cupRewards(samples.readyToAscend, content, null, multiplier, 2);
		expect(rewards).toEqual(
			expect.arrayContaining(['×1.5 team income', 'Opens the Circuit 2 source']),
		);
		expect(rewards.some((reward) => reward.startsWith('Free '))).toBe(true);
	});
});

describe('cupWonNews', () => {
	it('names the cup and what the win brings', () => {
		expect(
			cupWonNews(
				{ type: 'cupWon', cupId: 'duo-cup', circuit: 1 },
				{ state: samples.aiming, content, multiplier },
			),
		).toBe('duo-cup won · ×1.5 team income · Opens the support seat · Free box');
	});
});

describe('the free cases of a circuit cup', () => {
	/** A later run, one tick before it wins the cup of this circuit. */
	const aboutToWin = (circuit: number, bestCircuit: number): GameState => ({
		...samples.fullTeam,
		run: {
			...samples.fullTeam.run,
			startCircuit: circuit,
			circuit,
			cupsWon: 0,
			activeCup: { elapsedTicks: 1e6 },
		},
		permanent: { ...samples.fullTeam.permanent, ascensions: 1, bestCircuit },
	});

	it.each([
		['a new best circuit', 3, 2, 1, ' · Free box'],
		['the best circuit again', 3, 3, 0, ''],
		['a circuit below the best', 3, 5, 0, ''],
		['a new best after skipped circuits', 5, 2, 3, ' · Free box ×3'],
	])('match the rules for %s', (_, circuit, best, given, text) => {
		const before = aboutToWin(circuit, best);
		const { state: after, events } = advance(before, content, 1);
		const paid = events.filter(
			(event) => event.type === 'freeCase' && event.reason === 'newBestCircuit',
		);
		expect(paid).toMatchObject(given > 0 ? [{ caseId: 'box', count: given }] : []);

		const rewards = `×1.5 team income · Opens the Circuit ${circuit} source${text}`;
		expect(cupRewards(before, content, null, multiplier).join(' · ')).toBe(rewards);
		// A screen may show the win before or after it has the new state.
		for (const state of [before, after]) {
			const news = events.map((event) => cupWonNews(event, { state, content, multiplier }));
			expect(news.filter((line) => line !== null)).toEqual([
				`Circuit ${circuit} cup won · ${rewards}`,
			]);
		}
	});
});

describe('the free case of the Championship', () => {
	/** One tick before the win. */
	const aboutToWin = (ascensions: number, bestCircuit: number): GameState => ({
		...samples.fullTeam,
		run: {
			...samples.fullTeam.run,
			startCircuit: 1,
			circuit: 1,
			cupsWon: content.cups.size - 1,
			activeCup: { elapsedTicks: 1e6 },
		},
		permanent: { ...samples.fullTeam.permanent, ascensions, bestCircuit },
	});

	it.each([
		['the first win', 0, 0, 1, ' · Free box'],
		['a win in a later run', 1, 1, 0, ''],
	])('matches the rules for %s', (_, ascensions, best, given, text) => {
		const before = aboutToWin(ascensions, best);
		const { state: after, events } = advance(before, content, 1);
		const paid = events.filter((event) => event.type === 'freeCase');
		expect(paid).toMatchObject(given > 0 ? [{ caseId: 'box', count: given }] : []);

		const rewards = `×1.5 team income${text} · Lets you ascend`;
		expect(cupRewards(before, content, 'championship', multiplier).join(' · ')).toBe(rewards);
		for (const state of [before, after]) {
			const news = events.map((event) => cupWonNews(event, { state, content, multiplier }));
			expect(news.filter((line) => line !== null)).toEqual([`championship won · ${rewards}`]);
		}
	});

	it('is already named before the cup that puts the case on sale', () => {
		expect(cupRewards(samples.start, content, 'championship', multiplier)).toContain('Free box');
	});
});
