import { formatNum } from '@cscremental/format';
import { RANKS, SEATS, TICKS_PER_SECOND, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { RecruitsScreen } from './RecruitsScreen.tsx';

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
const count = (html: string, text: string) => html.split(text).length - 1;

describe('RecruitsScreen', () => {
	it('offers three recruits at a price, without the Coach, in the first run', () => {
		const html = show(samples.aiming);
		expect(count(html, 'class="badge ')).toBe(3);
		expect(html).toContain('12.0K');
		expect(html).toContain('items there count 20% more');
		expect(html).toContain('Uses blue items at full strength');
		expect(html).toContain('Win the duo-cup');
		expect(html).not.toContain('Coach');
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
		const html = show({ ...samples.twoRecruits, run: { ...run, recruits, offers } });
		const start = html.indexOf('class="recruit-offers"');
		const rifler = html.slice(start, html.indexOf('</section>', start));
		expect(count(rifler, 'badge-regular')).toBe(3);
		expect(count(rifler, 'Uses purple items at full strength')).toBe(3);
		expect(rifler).toContain('Stronger ones count as purple for now');
		expect(rifler).not.toContain('blue');
	});

	it('marks one pick per seat and signs all five with one button in later runs', () => {
		const html = show(samples.newTeam);
		expect(count(html, 'Coach&#x27;s pick')).toBe(SEATS.length);
		expect(html).toContain('Sign all 5');
		expect(html).toContain('aria-pressed="true" aria-label="Star Sample_19"');
	});

	it('says when a favourite slot is still locked', () => {
		expect(show(samples.newTeam)).toContain(', still locked');
		expect(show(samples.lateGame)).toContain(', still locked');
		const opened = {
			...samples.newTeam,
			permanent: {
				...samples.newTeam.permanent,
				treeLevels: { ...samples.newTeam.permanent.treeLevels, emblem: 1 },
			},
		};
		expect(show(opened)).not.toContain(', still locked');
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

	it('counts down until the Coach signs by himself', () => {
		const { session } = samples.newTeam;
		const waiting = {
			...samples.newTeam,
			run: { ...samples.newTeam.run, tick: 1000 },
			session: { ...session, idleTicks: 3 * TICKS_PER_SECOND },
		};
		expect(show(waiting)).toMatch(/role="timer">7s</);
		expect(show(waiting)).toContain('Scroll, tap, press a key, sign or star anyone');
		expect(show(samples.aiming)).not.toContain('role="timer"');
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
