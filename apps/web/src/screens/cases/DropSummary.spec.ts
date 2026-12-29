import type { OwnedCopy, SlotId } from '@cscremental/sim';
import { sampleContent as content } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DropSummary } from './DropSummary.tsx';

const blade: OwnedCopy = {
	id: 1,
	itemId: 'pink-blade',
	stars: 1,
	wear: 0.6,
	origin: { kind: 'case', caseId: 'box' },
	locked: false,
};

function show(openSlots: readonly SlotId[]): string {
	const drops = { copies: [blade], upgradedIds: [] };
	return renderToStaticMarkup(
		createElement(DropSummary, { drops, inventory: [blade], content, openSlots }),
	);
}

it('marks items whose slot is still locked', () => {
	expect(show(['sidearm', 'primary'])).toContain('Slot locked');
	expect(show(['sidearm', 'primary', 'blade'])).not.toContain('Slot locked');
});
