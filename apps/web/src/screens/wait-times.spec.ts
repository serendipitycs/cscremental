import { formatReadyIn } from '@cscremental/format';
import { aimUpgradePrice, casePrice, num, signingPrice, type Num } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import type * as React from 'react';
import { createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { expectedIncome } from '../game/recent-shooting.ts';
import type { ScreenProps } from '../ui/screens.ts';
import { CasesScreen } from './cases/CasesScreen.tsx';
import { CupsScreen } from './cups/CupsScreen.tsx';
import { sourceOffer } from './cups/sources.ts';
import { trainingOffer } from './cups/training.ts';
import { RangeScreen } from './range/RangeScreen.tsx';
import { SeatOffers } from './recruits/SeatOffers.tsx';

// Rendering to text can't read the settings of a browser, or stores without a server version.
vi.mock('../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));
vi.mock('react', async (load) => ({
	...(await load<typeof React>()),
	useSyncExternalStore: (_: unknown, get: () => unknown) => get(),
}));

/** Two recruits earn, and the next goal is to sign the third. */
const { run } = samples.twoRecruits;
const state = {
	...samples.twoRecruits,
	run: {
		...run,
		cupsWon: 2,
		activeCup: null,
		money: num(0),
		offers: { ...run.offers, rifler: samples.newTeam.run.offers.rifler },
	},
};

describe.each([
	{ player: 'shoots', recentShooting: { hitPay: num(5000), focus: 0.6 } },
	{ player: 'never shot', recentShooting: null },
])('the waits for someone who $player', ({ recentShooting }) => {
	const snapshot = { state, recentShooting, savedAt: null, saveError: null, stopped: false };

	const waitsOn = (Screen: FunctionComponent<ScreenProps>, shown = snapshot): string[] => {
		const props: ScreenProps = {
			snapshot: shown,
			content,
			dispatch: () => ({ ok: false, reason: 'unavailable' }),
			subscribeToEvents: () => () => {},
		};
		return renderToStaticMarkup(createElement(Screen, props)).match(/ready in [^<]+/g) ?? [];
	};
	const waitFor = (price: Num) =>
		formatReadyIn({ price, money: num(0), perSecond: expectedIncome(snapshot, content) });

	it('are the same for a recruit in the next goal and on the offers', () => {
		const [goal] = waitsOn(CupsScreen);
		expect(goal).toBe(waitFor(signingPrice(state, content, 'rifler')));
		const waits = renderToStaticMarkup(
			createElement(SeatOffers, {
				seat: content.seats.get('rifler')!,
				offers: state.run.offers.rifler,
				perSecond: expectedIncome(snapshot, content),
				state,
				content,
				dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
				onSign: () => {},
			}),
		).match(/ready in [^<]+/g);
		expect(waits).toEqual([goal, goal, goal]);
	});

	it('follow the same income for training, range upgrades and cases', () => {
		const training = trainingOffer(state, content, 'entry', '1')!;
		const upgrade = content.aimUpgrades.get('hit-pay')!;
		expect(waitsOn(CupsScreen)).toContain(waitFor(training.price));
		expect(waitsOn(RangeScreen)).toContain(waitFor(aimUpgradePrice(state, upgrade)));
		expect(waitsOn(CasesScreen)).toContain(waitFor(casePrice(state, content, 'box')!));
	});

	it('follow the same income for circuit sources', () => {
		const later = { ...state, run: { ...state.run, circuit: 2 } };
		const shown = { ...snapshot, state: later };
		const { price } = sourceOffer(later, content, 1, '1')!;
		const perSecond = expectedIncome(shown, content);
		expect(waitsOn(CupsScreen, shown)).toContain(
			formatReadyIn({ price, money: num(0), perSecond }),
		);
	});
});
