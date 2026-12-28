import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { START_CALIBER, type GameState, type OwnedCopy } from '@cscremental/sim';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ScreenProps } from '../../ui/screens.ts';
import { LoadoutScreen } from './LoadoutScreen.tsx';

vi.mock('../../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));

const emblem: OwnedCopy = {
	id: 1,
	itemId: 'pink-emblem',
	stars: 1,
	wear: 0.2,
	origin: { kind: 'case', caseId: 'box' },
	locked: false,
};

function withItems(inventory: readonly OwnedCopy[], extras: Partial<GameState['permanent']> = {}) {
	const fresh = samples.start;
	return {
		...fresh,
		run: {
			...fresh.run,
			recruits: {
				...fresh.run.recruits,
				entry: {
					aliasId: 'alias-001',
					favouriteSlot: 'sidearm',
					traitId: 'closer',
					caliber: START_CALIBER,
					trainingLevel: 1,
				},
			},
		},
		permanent: {
			...fresh.permanent,
			inventory,
			nextCopyId: inventory.length + 1,
			...extras,
		},
	} satisfies GameState;
}

function show(state: GameState): string {
	const props: ScreenProps = {
		snapshot: { savedAt: null, saveError: null, stopped: false, state },
		content,
		dispatch: () => ({ ok: false, reason: 'unavailable' }),
		subscribeToEvents: () => () => {},
	};
	return renderToStaticMarkup(createElement(LoadoutScreen, props));
}

describe('LoadoutScreen labels', () => {
	it('reads one copy of one item in the singular', () => {
		expect(show(withItems([emblem]))).toContain('1 copy of 1 item');
	});

	it('labels a copy in a locked slot as locked and leaves it out of the income multiplier', () => {
		const html = show(
			withItems([emblem], {
				loadouts: {
					...samples.start.permanent.loadouts,
					entry: {
						...samples.start.permanent.loadouts.entry,
						emblem: { copyId: 1, pinned: false },
					},
				},
			}),
		);
		expect(html).toContain('Slot locked');
		expect(html).not.toContain('in use');
		expect(html).toContain('×1');
		expect(html).not.toMatch(/×[2-9]/);
	});
});
