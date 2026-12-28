import { formatMultiplier, formatNum } from '@cscremental/format';
import { TICKS_PER_SECOND } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CupsScreen } from './CupsScreen.tsx';

// The settings behind the real one can only be read in a browser.
vi.mock('../../ui/use-format.ts', () => ({
	useFormat: () => ({ amount: formatNum, multiplier: formatMultiplier }),
}));

/** Between two cups, where the next goal also mentions ascending. */
function showAfter(minutes: number): string {
	const run = {
		...samples.lateGame.run,
		tick: minutes * 60 * TICKS_PER_SECOND,
		activeCup: null,
	};
	const state = { ...samples.lateGame, run };
	const html = renderToStaticMarkup(
		createElement(CupsScreen, {
			snapshot: { state, savedAt: null, saveError: null, stopped: false, lastDropId: null },
			content,
			dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
			subscribeToEvents: () => () => {},
		}),
	);
	return html.replace(/<[^>]*>/g, '');
}

describe('what ascending pays in a later run', () => {
	it('says when Renown starts, and never offers to ascend for none', () => {
		const text = showAfter(4);
		expect(text).toContain('Ascending pays Renown in 6m 00s.');
		expect(text).toContain('full in 26m 00s');
		expect(text).not.toContain('ascend now');
		expect(showAfter(10)).not.toContain('ascend now');
	});

	it('says what it pays now and when it is full', () => {
		const text = showAfter(26);
		expect(text).toContain('Or ascend now for 584 Renown. It pays in full in 4m 00s.');
		expect(text).toContain('730 Renown when full');
	});

	it('says only the amount once it is full', () => {
		const text = showAfter(30);
		expect(text).toContain('Or ascend now for 730 Renown.');
		expect(text).not.toMatch(/full in|when full/);
	});
});
