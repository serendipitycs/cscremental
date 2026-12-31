import { createGameState, num, type GameState } from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AimUpgrades } from './AimUpgrades.tsx';

vi.mock('../../ui/settings.ts', () => ({ useSettings: () => ({ notation: 'standard' }) }));

function show(state: GameState, focusUnlocked: boolean): string {
	return renderToStaticMarkup(
		createElement(AimUpgrades, {
			state,
			content,
			perSecond: num(1),
			dispatch: () => ({ ok: false as const, reason: 'unavailable' as const }),
			focusUnlocked,
		}),
	);
}

describe('AimUpgrades', () => {
	it('says that Hold to Fire opens the first seat', () => {
		const start = createGameState('seed');
		const html = show(
			{ ...start, run: { ...start.run, upgradeLevels: { 'auto-reload': 1 } } },
			false,
		);
		expect(html).toContain('Opens the entry seat, which starts the team.');
		expect(html).toContain(
			'aria-label="About hold-to-fire, a special upgrade that opens the entry seat"',
		);
	});

	it('marks no upgrade once every seat is open from the start', () => {
		expect(show(samples.newTeam, true)).not.toContain('range-star');
	});

	it('lists what is bought out last, in the usual order', () => {
		const { aiming } = samples;
		const run = { ...aiming.run, upgradeLevels: { 'auto-reload': 1, 'extra-targets': 4 } };
		const names = show({ ...aiming, run }, false).matchAll(/<h3>([a-z-]+)/g);
		expect([...names].map(([, name]) => name)).toEqual([
			'hit-pay',
			'forgiving-hitbox',
			'hold-to-fire',
			'extra-targets',
			'auto-reload',
		]);
	});

	it('puts each upgrade description on an icon, not in the list', () => {
		const html = show(createGameState('seed'), false);
		expect(html).toContain('aria-label="About hit-pay"');
		expect(html).toContain('Test content: hit-pay');
		expect(html).toContain('role="tooltip"');
		expect(html).not.toContain('<p class="muted">Test content: hit-pay</p>');
	});

	it('starts a first run with only Grip, then opens the next after a purchase', () => {
		const start = show(createGameState('seed'), false);
		expect(start).toContain('About hit-pay');
		expect(start).not.toContain('About extra-targets');
		expect(start).not.toContain('About bonus-bots');
		const afterGrip = createGameState('seed');
		const html = show(
			{ ...afterGrip, run: { ...afterGrip.run, upgradeLevels: { 'hit-pay': 1 } } },
			false,
		);
		expect(html).toContain('About extra-targets');
		expect(html).not.toContain('About auto-reload');
	});

	it('still shows an upgrade an old save already owns', () => {
		const start = createGameState('seed');
		const html = show(
			{ ...start, run: { ...start.run, upgradeLevels: { 'forgiving-hitbox': 2 } } },
			false,
		);
		expect(html).toContain('About forgiving-hitbox');
	});

	it('points to the team once that seat is open and empty', () => {
		const html = show(samples.aiming, false);
		expect(html).toContain('entry seat is open');
		expect(html).toContain('href="#team/recruits"');
	});

	it('stops pointing once a recruit is signed', () => {
		expect(show(samples.twoRecruits, true)).not.toContain('#team/recruits');
	});

	it('promises more pay per hit while hits still add money', () => {
		expect(show(samples.aiming, true)).toMatch(/→ .+ a hit/);
		expect(show(samples.aiming, true)).not.toContain('doesn’t raise income');
	});

	it('says a hit-pay upgrade does not raise income while subbed out', () => {
		const html = show(samples.fullTeam, true);
		expect(html).toContain('You’re subbed out, so this doesn’t raise income.');
		expect(html).not.toMatch(/→ .+ a hit/);
	});

	it('says a hit-pay upgrade does not raise income once Focus covers hits', () => {
		const full: GameState = {
			...samples.fullTeam,
			run: { ...samples.fullTeam.run, player: { seat: 'leader', isIn: true } },
			session: {
				...samples.fullTeam.session,
				range: { ...samples.fullTeam.session.range, focus: 1 },
			},
		};
		const html = show(full, true);
		expect(html).toContain('Hits fill Focus instead, so this doesn’t raise income.');
		expect(html).not.toMatch(/→ .+ a hit/);
	});
});
