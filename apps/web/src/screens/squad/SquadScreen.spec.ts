import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SquadScreen } from './SquadScreen.tsx';

vi.mock('../../ui/use-format.ts', () => ({
	useFormat: () => ({
		multiplier: (value: { toString: () => string }) => `×${value.toString()}`,
		whole: String,
	}),
}));

function show(state: (typeof samples)['secondSquad']): string {
	return renderToStaticMarkup(
		createElement(SquadScreen, {
			snapshot: { state, savedAt: null, saveError: null, stopped: false },
			content,
			dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
			subscribeToEvents: () => () => undefined,
		}),
	);
}

describe('SquadScreen', () => {
	it('shows the five recruits, the job and the shared loadout', () => {
		const html = show(samples.secondSquad);
		expect(html).toContain('Second squad');
		expect(html).toContain('prize-money');
		expect(html).toContain('scouting');
		expect(html.split('class="badge ').length - 1).toBe(5);
		expect(html).toContain('Shared loadout');
		expect(html).toContain('About the second squad');
		expect(html.indexOf('id="squad-team-title"')).toBeLessThan(
			html.indexOf('id="squad-job-title"'),
		);
	});

	it('does not say that the Coach picks the job', () => {
		const html = show(samples.secondSquad);
		expect(html).toContain('<legend>Preferred job</legend>');
		expect(html).toContain('About the preferred job');
		expect(html).not.toContain('Coach');
	});
});
