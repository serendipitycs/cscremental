import { formatNum } from '@cscremental/format';
import { RANKS, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RecruitsScreen } from './RecruitsScreen.tsx';
import { SeatOffers } from './SeatOffers.tsx';

// The settings behind the real one can only be read in a browser.
vi.mock('../../ui/use-format.ts', () => ({ useFormat: () => ({ amount: formatNum }) }));

function show(state: GameState): string {
	return renderToStaticMarkup(
		createElement(RecruitsScreen, {
			snapshot: { state, savedAt: null, saveError: null, stopped: false },
			content,
			dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
		}),
	);
}
function showOffers(state: GameState, seatId: 'entry' | 'rifler' | 'sniper'): string {
	const seat = content.seats.get(seatId)!;
	return renderToStaticMarkup(
		createElement(SeatOffers, {
			seat,
			offers: state.run.offers[seatId],
			perSecond: state.run.money,
			state,
			content,
			dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
			onSign: () => {},
		}),
	);
}
const count = (html: string, text: string) => html.split(text).length - 1;

describe('RecruitsScreen', () => {
	it('keeps every seat locked at the start, and offers a + once the first seat opens', () => {
		const start = show(samples.start);
		expect(count(start, '>Locked<')).toBe(4);
		expect(start).toContain('>You<');
		expect(start).not.toContain('Choose a recruit for');
		expect(start).not.toContain('class="recruit-offers"');

		const html = show(samples.aiming);
		expect(html).toContain('Choose a recruit for entry');
		expect(count(html, '>Locked<')).toBe(3);
		expect(html).toContain('12.0K');
		expect(html).not.toContain('class="badge ');
		expect(html).not.toContain('Coach');

		const offers = showOffers(samples.aiming, 'entry');
		expect(count(offers, 'class="badge ')).toBe(3);
		expect(offers).toContain('items there count 20% more');
		expect(offers).toContain('Uses blue items at full strength');
		expect(html).toContain('Win the duo-cup');
	});

	it('gives every offer the rank it would join at', () => {
		const { run } = samples.twoRecruits;
		const recruits = Object.fromEntries(
			Object.entries(run.recruits).map(([seat, recruit]) => [
				seat,
				recruit && { ...recruit, caliber: 1107 },
			]),
		) as typeof run.recruits;
		const offers = { ...run.offers, rifler: samples.newTeam.run.offers.rifler };
		const html = showOffers(
			{ ...samples.twoRecruits, run: { ...run, recruits, offers } },
			'rifler',
		);
		expect(count(html, 'badge-regular')).toBe(3);
		expect(count(html, 'Uses purple items at full strength')).toBe(3);
		expect(html).toContain('Stronger ones count as purple for now');
		expect(html).not.toContain('blue');
	});

	it('marks one pick per seat and signs all five with one button in later runs', () => {
		const html = show(samples.newTeam);
		expect(count(html, 'Choose a recruit for ')).toBe(5);
		expect(html).toContain('Choose a recruit for sniper');
		expect(html).toContain('Sign all 5');
		expect(html).not.toContain('class="recruit-offers"');
		expect(showOffers(samples.newTeam, 'sniper')).toContain('Coach&#x27;s pick');
		expect(showOffers(samples.newTeam, 'sniper')).toContain(
			'aria-pressed="true" aria-label="Star Sample_19"',
		);
	});

	it('says when a favourite slot is still locked', () => {
		expect(showOffers(samples.newTeam, 'sniper')).toContain(', still locked');
		expect(show(samples.lateGame)).not.toContain(', still locked');
		expect(show(samples.twoRecruits)).toContain('Show details');
		expect(show(samples.fullTeam)).toContain('Show details');
		expect(show(samples.fullTeam)).not.toContain('Favourite slot');
		const opened = {
			...samples.newTeam,
			permanent: {
				...samples.newTeam.permanent,
				treeLevels: { ...samples.newTeam.permanent.treeLevels, emblem: 1 },
			},
		};
		expect(showOffers(opened, 'sniper')).not.toContain(', still locked');
	});

	it('says so in the star hint when a starred recruit favours a locked slot', () => {
		const { run, permanent } = samples.newTeam;
		const offers = {
			...run.offers,
			sniper: run.offers.sniper.map((offer, index) =>
				index === 0 ? { ...offer, favouriteSlot: 'emblem' as const } : offer,
			),
		};
		const html = show({ ...samples.newTeam, run: { ...run, offers } });
		expect(html).toContain('favourite slot does nothing until that slot opens');
		expect(show(samples.newTeam)).not.toContain('favourite slot does nothing');
		expect(permanent.starredAliases.sniper).toBe('alias-019');
	});

	it('lets the player sign all five, and never counts down for the Coach', () => {
		const html = show(samples.newTeam);
		expect(html).toContain('Sign all 5');
		expect(html).not.toContain('role="timer"');
		expect(html).not.toContain('The Coach signs his picks in');
	});

	it('only offers to sub out once that is unlocked', () => {
		expect(show(samples.twoRecruits)).toContain('2 of 5');
		expect(show(samples.twoRecruits)).not.toContain('Your place');
		expect(show(samples.fullTeam)).toContain('Your place');
	});

	it('shows which recruit waits while the player is in', () => {
		expect(count(show(samples.fullTeam), 'You play here')).toBe(0);
		expect(count(show(samples.readyToAscend), 'You play here')).toBe(1);
	});

	it('writes out every rank', () => {
		for (const { caliber, id, name } of RANKS) {
			const { run } = samples.fullTeam;
			const entry = { ...run.recruits.entry!, caliber };
			const state = { ...samples.fullTeam, run: { ...run, recruits: { ...run.recruits, entry } } };
			expect(show(state)).toMatch(new RegExp(`badge-${id}[^]*<p>${name} `));
		}
	});

	it('shows a neutral callsign for an alias that was removed', () => {
		const { run } = samples.fullTeam;
		const entry = { ...run.recruits.entry!, aliasId: 'alias-900', traitId: 'removed' };
		const state = { ...samples.fullTeam, run: { ...run, recruits: { ...run.recruits, entry } } };
		expect(show(state)).toMatch(/>Entry \d+</);
	});
});
