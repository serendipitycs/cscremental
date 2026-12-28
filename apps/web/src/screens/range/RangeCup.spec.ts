import { formatMultiplier, formatWait } from '@cscremental/format';
import { nextCup, TICKS_PER_SECOND, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { cupWonNews, RangeCup } from './RangeCup.tsx';

vi.mock('../../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));

function show(state: GameState): string {
	return renderToStaticMarkup(
		createElement(RangeCup, {
			state,
			content,
			subscribeToEvents: () => () => {},
		}),
	);
}

const lastShot = (state: GameState, ticksSinceShot: number): GameState => ({
	...state,
	session: { ...state.session, range: { ...state.session.range, ticksSinceShot } },
});

describe('RangeCup', () => {
	it('shows the time left of a running cup', () => {
		const html = show(samples.twoRecruits);
		const cup = nextCup(samples.twoRecruits, content)!;
		const left = formatWait(
			(cup.ticks - samples.twoRecruits.run.activeCup!.elapsedTicks) / TICKS_PER_SECOND,
		);
		expect(html).toContain('trio-cup');
		expect(html).toContain(`${left} left`);
		expect(html).toContain('Shoot to keep it going.');
	});

	it('says the cup is paused when the player is not shooting', () => {
		const html = show(lastShot(samples.twoRecruits, 10 * TICKS_PER_SECOND));
		expect(html).toContain('Paused. Shoot to keep it going.');
	});

	it('shows a later cup that the team plays without the player', () => {
		const regional: GameState = {
			...samples.fullTeam,
			run: { ...samples.fullTeam.run, cupsWon: 4, activeCup: { elapsedTicks: 50 } },
		};
		const html = show(regional);
		expect(html).toContain('regional');
		expect(html).toContain('left');
		expect(html).not.toContain('Shoot to keep it going.');
	});

	it('is empty when no cup is running', () => {
		expect(show(samples.start)).toBe('');
	});
});

describe('cupWonNews', () => {
	it('names the cup and what the win brings', () => {
		expect(
			cupWonNews(
				{ type: 'cupWon', cupId: 'duo-cup', circuit: 1 },
				{ state: samples.aiming, content, multiplier: formatMultiplier },
			),
		).toBe('duo-cup won · ×1.5 team income · Opens the support seat · Free box');
	});

	it('names the source of the circuit that was won, though the next one has begun', () => {
		const { run, permanent } = samples.readyToAscend;
		const afterWin: GameState = {
			...samples.readyToAscend,
			run: { ...run, circuit: 3 },
			permanent: { ...permanent, bestCircuit: 2 },
		};
		const news = cupWonNews(
			{ type: 'cupWon', cupId: null, circuit: 2 },
			{ state: afterWin, content, multiplier: formatMultiplier },
		);
		expect(news).toContain('Circuit 2 cup won');
		expect(news).toContain('Opens the Circuit 2 source');
	});
});
