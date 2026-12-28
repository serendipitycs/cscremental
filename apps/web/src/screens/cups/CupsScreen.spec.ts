import { num } from '@cscremental/sim';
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

function show(name: SampleName, recentShooting: RecentShooting | null = null): string {
	const snapshot = { savedAt: null, saveError: null, stopped: false };
	const props: ScreenProps = {
		snapshot: { ...snapshot, state: samples[name], recentShooting },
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
