import { createGameState, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AimUpgrades } from './AimUpgrades.tsx';

vi.mock('../../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));

function show(state: GameState): string {
	return renderToStaticMarkup(
		createElement(AimUpgrades, {
			state,
			content,
			dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
			hasTeam: false,
		}),
	);
}

describe('AimUpgrades', () => {
	it('says that Hold to Fire opens the first seat', () => {
		expect(show(createGameState('seed'))).toContain('Opens the entry seat, which starts the team.');
	});

	it('points to the team once that seat is open and empty', () => {
		const html = show(samples.aiming);
		expect(html).toContain('The entry seat is open.');
		expect(html).toContain('href="#team/recruits"');
		expect(html).toContain('Sign a recruit on Team');
	});

	it('stops pointing once a recruit is signed', () => {
		expect(show(samples.twoRecruits)).not.toContain('Sign a recruit on Team');
	});
});
