import type { AimUpgrade, Content } from '@cscremental/content';
import {
	AIM_MODES,
	bodyHitPay,
	bonusBotChance,
	countOf,
	headHitboxScale,
	incomePerSecond,
	modifiedNumber,
	RANGE,
	rangeTargetLimit,
	type AimMode,
	type GameState,
	type Num,
} from '@cscremental/sim';

/** What one level of an aim upgrade changes in the player's current state. */
export type UpgradeGain =
	| { readonly kind: 'hit-pay'; readonly now: Num; readonly next: Num }
	| { readonly kind: 'focus-covers' }
	| { readonly kind: 'subbed-out' }
	| { readonly kind: 'targets'; readonly now: number; readonly next: number }
	/** This way to aim never shows more targets than it does now. */
	| { readonly kind: 'targets-full'; readonly mode: AimMode; readonly max: number }
	/** How much wider the head's hitbox is than without the upgrade, such as 0.1. */
	| { readonly kind: 'hitbox'; readonly now: number; readonly next: number }
	/** Targets in five lanes have no head. */
	| { readonly kind: 'no-heads' }
	/** Chance that a bot is a bonus bot, such as 0.05. */
	| { readonly kind: 'bonus'; readonly now: number; readonly next: number }
	| { readonly kind: 'unlock'; readonly unlock: AimUpgrade['unlocks'][number] };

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

function withLevel(state: GameState, id: string, level: number): GameState {
	const upgradeLevels = { ...state.run.upgradeLevels, [id]: level };
	return { ...state, run: { ...state.run, upgradeLevels } };
}

/** What buying the next level changes. Null when that is nothing this list knows. */
export function upgradeGain(
	state: GameState,
	content: Content,
	{ id, unlocks }: AimUpgrade,
): UpgradeGain | null {
	const level = countOf(state.run.upgradeLevels, id);
	return gainBetween(state, withLevel(state, id, level + 1), content, unlocks);
}

/** What the level that was bought last changed, so its `next` is what the player has now. */
export function lastGain(
	state: GameState,
	content: Content,
	{ id, unlocks }: AimUpgrade,
): UpgradeGain | null {
	const level = countOf(state.run.upgradeLevels, id);
	return gainBetween(withLevel(state, id, level - 1), state, content, unlocks);
}

function gainBetween(
	before: GameState,
	after: GameState,
	content: Content,
	[unlock]: AimUpgrade['unlocks'],
): UpgradeGain | null {
	const pay = { now: bodyHitPay(before, content), next: bodyHitPay(after, content) };
	if (pay.next.gt(pay.now)) {
		if (!before.run.player.isIn) return { kind: 'subbed-out' };
		if (hitsFillFocus(before, content) && hitsFillFocus(after, content)) {
			return { kind: 'focus-covers' };
		}
		return { kind: 'hit-pay', ...pay };
	}

	const { mode } = before.session.range;
	const targetsIn = (aimMode: AimMode) => ({
		now: rangeTargetLimit(before, content, aimMode),
		next: rangeTargetLimit(after, content, aimMode),
	});
	const targets = targetsIn(mode);
	if (targets.next > targets.now) return { kind: 'targets', ...targets };
	const byMouse = targetsIn('mouse');
	if (byMouse.next > byMouse.now) {
		return { kind: 'targets-full', mode, max: AIM_MODES[mode].maxTargets };
	}

	const head = {
		now: headHitboxScale(before, content) - 1,
		next: headHitboxScale(after, content) - 1,
	};
	if (head.next > head.now) {
		return mode === 'lanes' ? { kind: 'no-heads' } : { kind: 'hitbox', ...head };
	}

	const bonus = {
		now: bonusBotChance(before, content),
		next: bonusBotChance(after, content),
	};
	if (bonus.next > bonus.now) return { kind: 'bonus', ...bonus };

	return unlock ? { kind: 'unlock', unlock } : null;
}
