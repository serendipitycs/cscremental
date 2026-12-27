import type { AimUpgrade, Content, TargetType, TreeUnlock } from '@cscremental/content';
import { incomeMultiplier } from '../income.ts';
import { atLevel, modifiedAmount, type ActiveModifier } from '../modifiers.ts';
import type { Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import { notBuilt, type FeatureRules } from '../rules.ts';
import { countOf, type GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { hasTreeUnlock } from '../tree/index.ts';
import { RANGE } from './numbers.ts';
import type { Aim, AimMode } from './state.ts';

export { LANES, RANGE, RANGE_HEIGHT, RANGE_WIDTH } from './numbers.ts';
export type { Aim, AimMode, Point, RangeState, Target } from './state.ts';

export type RangeCommand =
	/** One shot. The rules decide what it hits, so the screen only says where it went. */
	| { readonly type: 'shoot'; readonly aim: Aim }
	/** Starts or moves holding to fire. Null lets go. */
	| { readonly type: 'holdFire'; readonly aim: Aim | null }
	| { readonly type: 'reload' }
	/** The range screen sends this when it opens and when the player switches. */
	| { readonly type: 'setAimMode'; readonly mode: AimMode }
	| { readonly type: 'buyAimUpgrade'; readonly aimUpgradeId: string };

export type RangeEvent =
	| {
			readonly type: 'targetHit';
			readonly targetId: number;
			readonly zone: 'body' | 'head';
			readonly pay: Num;
			/** After this hit. */
			readonly streak: number;
	  }
	| { readonly type: 'shotMissed'; readonly aim: Aim };

/** Missing: everything the range does. The standard target is `r1`, and `targets/` is for `t5`. */
export const rangeRules: FeatureRules<RangeCommand> = {
	commands: {
		shoot: notBuilt,
		holdFire: notBuilt,
		reload: notBuilt,
		setAimMode: (state, { mode }) => {
			const range = { ...state.session.range, mode, targets: [], heldAim: null };
			return { ...state, session: { ...state.session, range } };
		},
		buyAimUpgrade: notBuilt,
	},
};

/** The share of team income that the Focus bar adds right now, up to `RANGE.maxFocusBonus`. */
export function focusBonus(state: GameState, content: Content): number {
	void content;
	return state.run.player.isIn ? state.session.range.focus * RANGE.maxFocusBonus : 0;
}

/** Money for a body hit without a streak. Cups don't raise it, but `incomeMultiplier` does. */
export function bodyHitPay(state: GameState, content: Content): Num {
	return modifiedAmount(state, content, 'hitPay', RANGE.bodyPay).mul(
		incomeMultiplier(state, content),
	);
}

/** Some cups only advance while this is true. */
export function isShooting(state: GameState): boolean {
	return state.session.range.ticksSinceShot < RANGE.shootingSeconds * TICKS_PER_SECOND;
}

export function aimUpgradePrice(state: GameState, upgrade: AimUpgrade): Num {
	const level = countOf(state.run.upgradeLevels, upgrade.id);
	return levelPrice(upgrade.baseCost, upgrade.costGrowth, level);
}

export function hasAimUnlock(
	state: GameState,
	content: Content,
	unlock: AimUpgrade['unlocks'][number],
): boolean {
	return [...content.aimUpgrades.values()].some(
		({ id, unlocks }) => unlocks.includes(unlock) && countOf(state.run.upgradeLevels, id) > 0,
	);
}

export function aimUpgradeModifiers(state: GameState, content: Content): ActiveModifier[] {
	return [...content.aimUpgrades.values()].flatMap(({ id, modifiers }) => {
		const level = countOf(state.run.upgradeLevels, id);
		return level > 0 ? modifiers.map((modifier) => atLevel(modifier, level)) : [];
	});
}

const TARGET_UNLOCKS: Readonly<Record<TargetType['id'], TreeUnlock | null>> = {
	standard: null,
	plate: 'plateTargets',
	pair: 'pairTargets',
	runner: 'runnerTargets',
};

/** The target types that can appear. Those without a content file never do. */
export function openTargetTypes(state: GameState, content: Content): TargetType[] {
	return [...content.targets.values()].filter(({ id }) => {
		const unlock = TARGET_UNLOCKS[id];
		return unlock === null || hasTreeUnlock(state, content, unlock);
	});
}
