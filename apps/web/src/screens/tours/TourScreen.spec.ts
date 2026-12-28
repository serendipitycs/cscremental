import type { Content } from '@cscremental/content';
import {
	createGameState,
	nextTourCup,
	num,
	type GameState,
	type RunState,
	type TourState,
} from '@cscremental/sim';
import { formatNum } from '@cscremental/format';
import { samples } from '@cscremental/sim/samples';
import { tourContent, tourSamples } from '@cscremental/sim/tour-samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { openPlaces, SCREENS, type ScreenProps } from '../../ui/screens.ts';
import { newsText, tourCupName } from './tour-text.ts';
import { TourScreen } from './TourScreen.tsx';

// Rendering to text can't read the settings of a browser.
vi.mock('../../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));

function show(state: GameState, content: Content = tourContent): string {
	const props: ScreenProps = {
		snapshot: { state, savedAt: null, saveError: null, stopped: false },
		content,
		dispatch: () => ({ ok: false, reason: 'unavailable' }),
		subscribeToEvents: () => () => {},
	};
	return renderToStaticMarkup(createElement(TourScreen, props)).replace(/<[^>]*>/g, ' ');
}

function change(state: GameState, tours: Partial<TourState>, latestDay?: string): GameState {
	const { permanent } = state;
	return {
		...state,
		permanent: {
			...permanent,
			latestDay: latestDay ?? permanent.latestDay,
			tours: { ...permanent.tours!, ...tours },
		},
	};
}

const withRun = (state: GameState, run: Partial<RunState>): GameState => ({
	...state,
	run: { ...state.run, ...run },
});

it('only has a place in the navigation once Tours are open', () => {
	const hasPlace = (state: GameState) => openPlaces(SCREENS, state).some(({ id }) => id === 'tour');
	expect(hasPlace(createGameState('new'))).toBe(false);
	expect(hasPlace(samples.lateGame)).toBe(false);
	expect(hasPlace(tourSamples.tourStart)).toBe(true);
	expect(hasPlace(tourSamples.tourOffSeason)).toBe(true);
});

describe('in a season', () => {
	it('shows the time left, the track and the Tour cup', () => {
		const html = show(tourSamples.tourItemChoice);
		expect(html).toContain('26 days left, until February 21');
		expect(html).toContain('10 of 30 tiers');
		expect(html).toContain('Tour cup');
		expect(html).toContain('Your list is full');
		expect(html).toContain('1 more is open and can be done after this one.');
	});

	it('goes on after the track is finished, until the last day is over', () => {
		const html = show(tourSamples.tourFinished);
		expect(html).toContain('Last day, ends at midnight');
		expect(html).toContain('Every 6 Marks bring another harbor-box.');
		expect(html).toContain('You finished every contract.');
		expect(html).toContain('You finished every weekly contract of this Tour.');
	});

	it('says when the next weekly contract opens', () => {
		const harbor = { marks: 5, finishedWeeklies: ['harbor-week-1'], weeklyProgress: 0 };
		const html = show(change(tourSamples.tourStart, { seasons: { harbor } }));
		expect(html).toContain('The next one opens in 7 days.');
	});

	it('skips a contract that content no longer has', () => {
		const contracts = [{ contractId: 'gone', progress: 0 }];
		expect(show(change(tourSamples.tourStart, { contracts }))).not.toContain('gone');
	});
});

describe('between seasons', () => {
	it('names the next date only when it is known', () => {
		expect(show(tourSamples.tourOffSeason)).toContain('Starts on March 1, in 5 days');
		const html = show(change(tourSamples.tourOffSeason, {}, '2027-05-01'));
		expect(html).toContain('The next Tour is being prepared.');
		expect(html).not.toContain('Starts on');
	});

	it('shows no result to a player who joined after the season', () => {
		const html = show(change(tourSamples.tourOffSeason, { seasons: {} }));
		expect(html).toContain('Off-season');
		expect(html).not.toContain('Your final result');
	});

	it('still offers an item that waits, one at a time', () => {
		const choice = { seasonId: 'harbor', rarity: 'pink' } as const;
		const html = show(change(tourSamples.tourOffSeason, { itemChoices: [choice, choice] }));
		expect(html).toContain('Take harbor-gloves');
		expect(html).toContain('you have 1');
		expect(html).toContain('After it, 1 more waits.');
	});
});

describe('the Tour cup', () => {
	it('shows its fee, and that it has to be earned first', () => {
		const { tourStart } = tourSamples;
		const fee = formatNum(nextTourCup(tourStart, tourContent)!.fee);
		expect(show(tourStart)).toContain(`Enter for ${fee}`);
		expect(show(withRun(tourStart, { money: num(0) }))).toContain(`0 of ${fee}`);
	});

	it('needs a full team', () => {
		const html = show(
			withRun(tourSamples.tourStart, { recruits: createGameState('new').run.recruits }),
		);
		expect(html).toContain('Sign all five recruits');
		expect(html).not.toContain('Enter for');
	});

	it('shows the time left while it runs, and the wins of this run', () => {
		const html = show(tourSamples.tourCupRunning);
		expect(html).toContain('just let it run');
		expect(html).toMatch(/Playing.*left/);
		expect(html).toContain('1 won in this run');
		expect(html).not.toContain('Enter for');
	});

	it('has the name and rival of the season it was entered in', () => {
		const cup = { name: 'Harbor Cup', rival: { name: 'Gulls', description: 'Loud and early.' } };
		const harbor = { ...tourContent.seasons.get('harbor')!, cup };
		const named = { ...tourContent, seasons: new Map(tourContent.seasons).set('harbor', harbor) };
		for (const state of [tourSamples.tourStart, tourSamples.tourCupAfterSeason]) {
			const html = show(state, named);
			expect(html).toMatch(/Tour cup\s+Harbor Cup/);
			expect(html).toContain('Gulls');
			expect(html).toContain('Loud and early.');
		}
		expect(newsText({ type: 'tourCupWon', seasonId: 'harbor' }, named)).toBe('Harbor Cup won');
		expect(tourCupName(named, 'harbor')).toBe('Harbor Cup');
		expect(tourCupName(named, 'summit')).toBe('Tour cup');
	});

	it('stays after its season until it has finished', () => {
		const running = tourSamples.tourCupAfterSeason;
		expect(show(running)).toContain('The harbor Tour is over, but this cup still counts for it.');
		expect(show(withRun(running, { tourCup: null }))).not.toContain('Tour cup');
	});
});

describe('looks', () => {
	it('stay hidden until the player owns one', () => {
		expect(show(change(tourSamples.tourStart, { seasons: {} }))).not.toContain('Looks');
	});

	it('offer what the player owns of each kind, and the default', () => {
		const html = show(tourSamples.tourFinished);
		for (const kind of ['Badge frame', 'Range backdrop', 'Target look', 'Hit effect']) {
			expect(html).toMatch(new RegExp(`${kind}\\s+Default`));
		}
		expect(html).toContain('harbor-signature-badgeframe');
	});

	it('stay available between seasons', () => {
		expect(show(tourSamples.tourOffSeason)).toContain('Looks');
	});
});
