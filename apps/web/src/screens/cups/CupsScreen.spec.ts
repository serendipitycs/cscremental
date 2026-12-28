import { TICKS_PER_SECOND, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples, type SampleName } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ScreenProps } from '../../ui/screens.ts';
import { AscendDialog } from './AscendDialog.tsx';
import { CupsScreen } from './CupsScreen.tsx';

// Rendering to text can't read the settings of a browser.
vi.mock('../../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));

function show(name: SampleName): string {
	return showState(samples[name]);
}

function showState(state: GameState): string {
	const snapshot = { savedAt: null, saveError: null, stopped: false };
	const props: ScreenProps = {
		snapshot: { ...snapshot, state },
		content,
		dispatch: () => ({ ok: false, reason: 'unavailable' }),
		subscribeToEvents: () => () => {},
	};
	return renderToStaticMarkup(createElement(CupsScreen, props));
}

const lastShot = (state: GameState, ticksSinceShot: number): GameState => ({
	...state,
	session: { ...state.session, range: { ...state.session.range, ticksSinceShot } },
});

describe('CupsScreen', () => {
	it.each(Object.keys(samples) as SampleName[])('shows one next goal in the sample %s', (name) => {
		expect(show(name).match(/Next goal/g)).toHaveLength(1);
	});

	it('says what opens a locked seat, and how the Coach joins', () => {
		const html = show('twoRecruits');
		expect(html).toContain('Opens when you win the trio-cup');
		expect(html).toContain('2 of 5 signed');
	});

	it('says a cup that needs the player only moves while they shoot, even just after a shot', () => {
		const shooting = showState(lastShot(samples.twoRecruits, 0));
		const idle = showState(lastShot(samples.twoRecruits, 10 * TICKS_PER_SECOND));
		for (const html of [shooting, idle]) {
			expect(html).toContain('This cup only moves on while you shoot, and it can’t be lost.');
			expect(html).not.toContain('just let it run');
		}
	});

	it('says a cup the team plays alone can be left running', () => {
		const regional: GameState = {
			...samples.fullTeam,
			run: { ...samples.fullTeam.run, cupsWon: 4, activeCup: { elapsedTicks: 50 } },
		};
		const html = showState(lastShot(regional, 10 * TICKS_PER_SECOND));
		expect(html).toContain('Your team is playing. A cup can’t be lost, so just let it run.');
		expect(html).not.toContain('only moves on while you shoot');
	});
});

describe('AscendDialog', () => {
	it('shows what is paid, lost and kept next to the button that confirms', () => {
		const html = renderToStaticMarkup(
			createElement(AscendDialog, {
				state: samples.readyToAscend,
				content,
				onConfirm: () => true,
				onCancel: () => {},
			}),
		);
		for (const text of ['+10 Renown', 'You lose', 'You keep', 'Not yet', 'Ascend for 10 Renown']) {
			expect(html).toContain(text);
		}
	});
});
