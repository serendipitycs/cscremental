import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { hitsFillFocus, upgradeGain } from './upgrade-gain.ts';

const hitPay = content.aimUpgrades.get('hit-pay')!;
const autoReload = content.aimUpgrades.get('auto-reload')!;
const holdToFire = content.aimUpgrades.get('hold-to-fire')!;

const shooting = (state: typeof samples.fullTeam, focus: number) => ({
	...state,
	run: { ...state.run, player: { ...state.run.player, isIn: true } },
	session: { ...state.session, range: { ...state.session.range, focus } },
});

describe('upgradeGain', () => {
	it('shows the pay per hit while hits still add money', () => {
		expect(upgradeGain(samples.aiming, content, hitPay)).toMatchObject({ kind: 'hit-pay' });
		expect(hitsFillFocus(samples.aiming, content)).toBe(false);
	});

	it('says Focus already covers hits once the team earns more than they do', () => {
		const full = shooting(samples.fullTeam, 1);
		expect(hitsFillFocus(full, content)).toBe(true);
		expect(upgradeGain(full, content, hitPay)).toEqual({ kind: 'focus-covers' });
	});

	it('promises nothing while the player is out, because nobody shoots', () => {
		expect(upgradeGain(samples.fullTeam, content, hitPay)).toEqual({ kind: 'subbed-out' });
	});

	it('says nothing for upgrades that do not change pay per hit', () => {
		expect(upgradeGain(samples.start, content, autoReload)).toBeNull();
		expect(upgradeGain(samples.aiming, content, holdToFire)).toBeNull();
	});
});
