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
	const snapshot = { savedAt: null, saveError: null, stopped: false };
	const props: ScreenProps = {
		snapshot: { ...snapshot, state: samples[name] },
		content,
		dispatch: () => ({ ok: false, reason: 'unavailable' }),
		subscribeToEvents: () => () => {},
	};
	return renderToStaticMarkup(createElement(CupsScreen, props));
}

describe('CupsScreen', () => {
	it.each(Object.keys(samples) as SampleName[])('shows one next goal in the sample %s', (name) => {
		expect(show(name).match(/Next goal/g)).toHaveLength(1);
	});

	it('says what opens a locked seat, and how the Coach joins', () => {
		const html = show('twoRecruits');
		expect(html).toContain('Opens when you win the trio-cup');
		expect(html).toContain('2 of 5 signed');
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
