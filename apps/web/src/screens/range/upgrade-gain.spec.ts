import {
	applyCommand,
	bodyHitPay,
	bonusBotChance,
	headHitboxScale,
	num,
	rangeTargetLimit,
	type AimMode,
	type GameState,
} from '@cscremental/sim';
import { sampleContent as content, samples } from '@cscremental/sim/samples';
import { describe, expect, it } from 'vitest';
import { hitsFillFocus, lastGain, upgradeGain } from './upgrade-gain.ts';

const hitPay = content.aimUpgrades.get('hit-pay')!;
const targets = content.aimUpgrades.get('extra-targets')!;
const hitbox = content.aimUpgrades.get('forgiving-hitbox')!;
const bonus = content.aimUpgrades.get('bonus-bots')!;

/** With enough cash for every level. */
const withLevels = (upgradeLevels: Record<string, number>, mode: AimMode): GameState => ({
	...samples.start,
	run: { ...samples.start.run, money: num('1e30'), upgradeLevels },
	session: { ...samples.start.session, range: { ...samples.start.session.range, mode } },
});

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

	it('names what a one-off upgrade opens', () => {
		const autoReload = content.aimUpgrades.get('auto-reload')!;
		expect(upgradeGain(samples.start, content, autoReload)).toEqual({
			kind: 'unlock',
			unlock: 'autoReload',
		});
	});

	it('promises for each level what buying it really gives', () => {
		for (const [upgrade, read] of [
			[hitPay, (state: GameState) => bodyHitPay(state, content)],
			[targets, (state: GameState) => rangeTargetLimit(state, content, 'mouse')],
			[hitbox, (state: GameState) => headHitboxScale(state, content) - 1],
			[bonus, (state: GameState) => bonusBotChance(state, content)],
		] as const) {
			let state = withLevels({ [upgrade.id]: 0 }, 'mouse');
			for (let level = 1; level <= upgrade.maxLevel!; level++) {
				const gain = upgradeGain(state, content, upgrade);
				const bought = applyCommand(state, content, {
					type: 'buyAimUpgrade',
					aimUpgradeId: upgrade.id,
				});
				if (!bought.ok) throw new Error(bought.reason);
				expect(gain).toMatchObject({ now: read(state), next: read(bought.state) });
				expect(lastGain(bought.state, content, upgrade)).toEqual(gain);
				state = bought.state;
			}
		}
	});

	it('promises no target that this way to aim never shows', () => {
		const levels = { [targets.id]: 2 };
		expect(upgradeGain(withLevels(levels, 'mouse'), content, targets)).toEqual({
			kind: 'targets',
			now: 3,
			next: 4,
		});
		for (const mode of ['touch', 'lanes'] as const) {
			expect(upgradeGain(withLevels(levels, mode), content, targets)).toEqual({
				kind: 'targets-full',
				mode,
				max: 3,
			});
		}
	});

	it('promises no larger hitbox in five lanes, where targets have none', () => {
		expect(upgradeGain(withLevels({}, 'lanes'), content, hitbox)).toEqual({ kind: 'no-heads' });
	});
});
