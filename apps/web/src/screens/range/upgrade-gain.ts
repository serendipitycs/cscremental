import type { AimUpgrade, Content } from '@cscremental/content';
import {
	bodyHitPay,
	countOf,
	incomePerSecond,
	modifiedNumber,
	RANGE,
	type GameState,
	type Num,
} from '@cscremental/sim';

/** What buying the next level of an aim upgrade changes in the player's current state. */
export type UpgradeGain =
	| { readonly kind: 'hit-pay'; readonly now: Num; readonly next: Num }
	| { readonly kind: 'focus-covers' }
	| { readonly kind: 'subbed-out' };

const maxHitWorth = (pay: Num) =>
	pay.mul(RANGE.headshotMultiplier).mul(1 + RANGE.streakBonus * RANGE.maxStreak);

/**
 * Hits add no money when even a streak of headshots, at the current fire rate, is worth less than
 * the Focus income over the same time.
 */
export function hitsFillFocus(state: GameState, content: Content): boolean {
	const { focus } = incomePerSecond(state, content);
	if (!focus.gt(0)) return false;
	const rate = Math.min(
		modifiedNumber(state, content, 'fireRate', RANGE.fireRate),
		RANGE.maxHitsPerSecond,
	);
	return maxHitWorth(bodyHitPay(state, content)).mul(rate).lte(focus);
}

function withNextLevel(state: GameState, id: string): GameState {
	const { upgradeLevels } = state.run;
	const levels = { ...upgradeLevels, [id]: countOf(upgradeLevels, id) + 1 };
	return { ...state, run: { ...state.run, upgradeLevels: levels } };
}

/** Null when the next level doesn't change pay per hit. */
export function upgradeGain(
	state: GameState,
	content: Content,
	upgrade: AimUpgrade,
): UpgradeGain | null {
	const next = withNextLevel(state, upgrade.id);
	const now = bodyHitPay(state, content);
	const after = bodyHitPay(next, content);
	if (!after.gt(now)) return null;
	if (!state.run.player.isIn) return { kind: 'subbed-out' };
	if (hitsFillFocus(state, content) && hitsFillFocus(next, content)) {
		return { kind: 'focus-covers' };
	}
	return { kind: 'hit-pay', now, next: after };
}
