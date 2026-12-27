import { createGameState, SEATS } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { howToOpen, offersToShow, rankProgress } from './recruit-view.ts';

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
	[1000, 0, 'Regular at 1100'],
	[1275, 0.5, 'Star at 1350'],
	[1600, 1, 'Top rank'],
])('shows a Caliber of %d as %d of the way: %s', (caliber, value, text) => {
	const progress = rankProgress(samples.fullTeam, content, 'entry', { ...recruit, caliber });
	expect(progress.value).toBeCloseTo(value);
	// Once the rules can tell, it counts cups instead.
	if (!progress.text.includes(' in ')) expect(progress.text).toBe(text);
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
