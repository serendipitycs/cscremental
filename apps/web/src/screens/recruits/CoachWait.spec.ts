import { samples, type SampleName } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CoachWaitBanner } from './CoachWait.tsx';

const show = (name: SampleName) =>
	renderToStaticMarkup(createElement(CoachWaitBanner, { state: samples[name] }));

describe('CoachWaitBanner', () => {
	it('stays away, because the Coach never signs by himself', () => {
		expect(show('newTeam')).toBe('');
		expect(show('aiming')).toBe('');
		expect(show('fullTeam')).toBe('');
	});
});
