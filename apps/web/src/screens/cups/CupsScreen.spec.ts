import { num, SEATS, TICKS_PER_SECOND, type GameState, type RunState } from '@cscremental/sim';
import { sampleContent as content, samples, type SampleName } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ScreenProps } from '../../ui/screens.ts';
import type { RecentShooting } from '../../game/recent-shooting.ts';
import { AscendDialog } from './AscendDialog.tsx';
import { CupsScreen } from './CupsScreen.tsx';

// Rendering to text can't read the settings of a browser.
vi.mock('../../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));

const show = (name: SampleName, recentShooting: RecentShooting | null = null): string =>
	render(samples[name], recentShooting);

function render(state: GameState, recentShooting: RecentShooting | null = null): string {
	const snapshot = { savedAt: null, saveError: null, stopped: false };
	const props: ScreenProps = {
		snapshot: { ...snapshot, state, recentShooting },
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

	it('lists what Focus adds only once it is unlocked', () => {
		expect(show('start')).not.toContain('Focus');
		expect(show('aiming')).not.toContain('Focus');
		expect(show('twoRecruits')).toContain('Your Focus adds');
	});

	it('says what opens a locked seat, and how the Coach joins', () => {
		const html = show('twoRecruits');
		expect(html).toContain('Opens when you win the trio-cup');
		expect(html).toContain('2 of 5 signed');
		expect(html).toContain('He starts off');
	});

	it('says that the Coach does nothing yet', () => {
		expect(show('fullTeam')).toContain('He does nothing for now');
		expect(show('newTeam')).not.toContain('The Coach signs his picks if nobody chooses');
	});

	it('says a cup that needs the player only moves while they shoot, even just after a shot', () => {
		const shooting = render(lastShot(samples.twoRecruits, 0));
		const idle = render(lastShot(samples.twoRecruits, 10 * TICKS_PER_SECOND));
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
		const html = render(lastShot(regional, 10 * TICKS_PER_SECOND));
		expect(html).toContain('Your team is playing. A cup can’t be lost, so just let it run.');
		expect(html).not.toContain('only moves on while you shoot');
	});

	it('shows what a circuit cup after the Championship brings', () => {
		const html = show('readyToAscend');
		expect(html).toContain('Circuit 2 cup');
		expect(html).toContain('Opens the Circuit 2 source');
	});

	it('explains circuit sources where they first appear', () => {
		expect(show('lateGame')).toContain(
			'A circuit source is income that opens when you win that circuit',
		);
	});

	it('hides circuit sources until a circuit opens one', () => {
		expect(show('fullTeam')).not.toContain('Circuit sources');
		expect(show('readyToAscend')).toContain('Circuit sources');
		expect(show('lateGame')).toContain('Buy Circuit 73 source');
	});

	it('shows each income step as an amount, with the multiplier beside it', () => {
		const html = show('fullTeam');
		expect(html).toContain('Cups won');
		expect(html).toContain('Items and bonuses');
		expect(html).toMatch(/cups-income-note[^>]*>×/);
		expect(html).toContain('Next goal');
	});
});

describe('the wait for the next goal', () => {
	const goal = (shooting: RecentShooting | null) =>
		/ready in [^<]+|earn it by aiming/.exec(show('start', shooting))?.[0];

	it('needs income to give a time', () => {
		expect(goal(null)).toBe('earn it by aiming');
	});

	it('counts recent pay from hits', () => {
		expect(goal({ hitPay: num(10), focus: 0 })).toMatch(/^ready in/);
	});
});

describe('what ascending pays in a later run', () => {
	/** Between two cups, where the next goal also mentions ascending. */
	const showAfter = (minutes: number, recruits = samples.lateGame.run.recruits): string => {
		const tick = minutes * 60 * TICKS_PER_SECOND;
		const run = { ...samples.lateGame.run, tick, activeCup: null, recruits };
		return render({ ...samples.lateGame, run }).replace(/<[^>]*>/g, '');
	};

	it('says when Renown starts, and never offers to ascend for none', () => {
		const text = showAfter(4);
		expect(text).toContain('Ascending pays Renown in 6m 00s.');
		expect(text).toContain('full in 26m 00s');
		expect(text).not.toContain('ascend now');
		expect(showAfter(10)).not.toContain('ascend now');
	});

	it('says what it pays now and when it is full', () => {
		const text = showAfter(26);
		expect(text).toContain('Or ascend now for 584 Renown. It pays in full in 4m 00s.');
		expect(text).toContain('730 Renown when full');
	});

	it('says only the amount once it is full', () => {
		const text = showAfter(30);
		expect(text).toContain('Or ascend now for 730 Renown.');
		expect(text).not.toMatch(/full in|when full/);
	});

	it('advises to ascend once it is full and everyone is a Legend', () => {
		const advice = 'ascending now is faster than staying in this run.';
		const legends = Object.fromEntries(
			SEATS.map((seat) => [seat, { ...samples.lateGame.run.recruits[seat]!, caliber: 1500 }]),
		) as RunState['recruits'];
		expect(showAfter(30, legends)).toContain(advice);
		expect(showAfter(30, legends)).toContain('Renown full');
		expect(showAfter(29, legends)).not.toContain(advice);
		expect(showAfter(29, legends)).not.toContain('Renown full');
		expect(showAfter(30)).not.toContain(advice);
		expect(show('readyToAscend')).not.toContain(advice);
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
