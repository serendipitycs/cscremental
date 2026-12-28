import { createGameState, SEATS } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import {
	howToOpen,
	isSlotLocked,
	offersToShow,
	rankProgress,
	starredFavouriteIsLocked,
} from './recruit-view.ts';

const recruit = samples.fullTeam.run.recruits.entry!;

it('says what opens each seat', () => {
	const texts = SEATS.map((seat) => howToOpen(content.seats.get(seat)!, content));
	expect(texts).toEqual([
		'Buy hold-to-fire',
		'Win the duo-cup',
		'Win the trio-cup',
		'Win the squad-cup',
		'Win the city-league',
	]);
});

it.each([
	['start', 1000, 0, 'Regular in 2 cups'],
	['fullTeam', 1275, 0.5, 'Star in 2 cups'],
	['fullTeam', 1349, 149 / 150, 'Star in 1 cup'],
	['lateGame', 1600, 1, 'Top rank'],
] as const)('in %s, a Caliber of %d is %d of the way: %s', (sample, caliber, value, text) => {
	const { run } = samples[sample];
	const entry = { ...recruit, caliber };
	const state = { ...samples[sample], run: { ...run, recruits: { ...run.recruits, entry } } };
	const progress = rankProgress(state, content, 'entry', entry);
	expect(progress.value).toBeCloseTo(value);
	expect(progress.text).toBe(text);
});

describe('locked favourite slots', () => {
	it('treats only slots the tree has not opened as locked', () => {
		expect(isSlotLocked(samples.newTeam, content, 'sidearm')).toBe(false);
		expect(isSlotLocked(samples.newTeam, content, 'emblem')).toBe(true);
		expect(isSlotLocked(samples.start, content, 'gloves')).toBe(true);
	});

	it('notices a starred recruit whose favourite is still locked', () => {
		expect(starredFavouriteIsLocked(samples.newTeam, content)).toBe(false);
		const { run } = samples.newTeam;
		const offers = {
			...run.offers,
			sniper: run.offers.sniper.map((offer, index) =>
				index === 0 ? { ...offer, favouriteSlot: 'emblem' as const } : offer,
			),
		};
		expect(starredFavouriteIsLocked({ ...samples.newTeam, run: { ...run, offers } }, content)).toBe(
			true,
		);
	});
});

describe('offersToShow', () => {
	const none = createGameState('seed').run.offers;
	const all = samples.newTeam.run.offers;

	it('keeps the offers of a signed seat while others are open', () => {
		const shown = offersToShow(all, { ...all, entry: [] });
		expect(shown).toBe(all);
	});

	it('clears them once every seat is signed', () => {
		expect(offersToShow(all, none).entry).toEqual([]);
	});

	it('shows new offers at once, and settles on them', () => {
		const shown = offersToShow(none, all);
		expect(shown).toEqual(all);
		expect(offersToShow(shown, all)).toBe(shown);
	});
});
