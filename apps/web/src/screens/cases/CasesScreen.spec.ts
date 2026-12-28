import { formatNum } from '@cscremental/format';
import type { GameState, RunState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import type * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CasesScreen } from './CasesScreen.tsx';

// The settings behind the real one can only be read in a browser.
vi.mock('../../ui/use-format.ts', () => ({ useFormat: () => ({ amount: formatNum }) }));
// What the Coach opened comes from a store that React only reads in a browser.
vi.mock('react', async (importOriginal) => ({
	...(await importOriginal<typeof React>()),
	useSyncExternalStore: (_: unknown, get: () => unknown) => get(),
}));

function show(state: GameState): string {
	return renderToStaticMarkup(
		createElement(CasesScreen, {
			snapshot: { state, savedAt: null, saveError: null, stopped: false, lastDropId: null },
			content,
			dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
			subscribeToEvents: () => () => {},
		}),
	);
}
/** The late game owns bulk opening. */
const later = (run: Partial<RunState>) =>
	show({ ...samples.lateGame, run: { ...samples.lateGame.run, ...run } });
const buyActions = (html: string) =>
	[...html.matchAll(/>(Buy \d+) [^<]*: <\/span>/g)].map(([, action]) => action);

describe('buying cases', () => {
	it('sells ten at once, or what is left when that is less', () => {
		expect(buyActions(later({ tick: 700 * 12, casesBought: 0 }))).toEqual(['Buy 1', 'Buy 10']);
		expect(buyActions(later({ tick: 700 * 12, casesBought: 9 }))).toEqual(['Buy 1', 'Buy 3']);
		expect(buyActions(later({ tick: 700 * 12, casesBought: 11 }))).toEqual(['Buy 1']);
	});

	it('shows an empty shop and the time to the next case', () => {
		const html = later({ tick: 700 * 12 + 300, casesBought: 12 });
		expect(html).toContain('Out of stock');
		expect(html).toContain('>40s<');
	});

	it('shows no stock in the first run', () => {
		const html = show(samples.fullTeam);
		expect(buyActions(html)).toEqual(['Buy 1']);
		expect(html).not.toContain('in the shop');
	});
});
