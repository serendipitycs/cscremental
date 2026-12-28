import { samples, type SampleName } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CoachWaitBanner } from './CoachWait.tsx';

const show = (name: SampleName) =>
	renderToStaticMarkup(createElement(CoachWaitBanner, { state: samples[name] }));

describe('CoachWaitBanner', () => {
	it('shows the countdown and a way to the offers while a new team is waiting', () => {
		const html = show('newTeam');
		expect(html).toContain('The Coach signs his picks in');
		expect(html).toContain('role="status"');
		expect(html).toMatch(/role="timer">10s</);
		expect(html).toContain('href="#team/recruits"');
		expect(html).toContain('See the offers');
	});

	it('stays away when the Coach will not sign', () => {
		expect(show('aiming')).toBe('');
		expect(show('fullTeam')).toBe('');
	});
});
