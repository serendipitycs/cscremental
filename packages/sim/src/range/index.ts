import type { AimUpgrade, Content, TargetType, TreeUnlock } from '@cscremental/content';
import { incomeMultiplier } from '../income.ts';
import { keepLatest } from '../latest.ts';
import { atLevel, modifiedAmount, modifiedNumber, type ActiveModifier } from '../modifiers.ts';
import type { Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import type { FeatureRules } from '../rules.ts';
import { countOf, type GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { hasTreeUnlock } from '../tree/index.ts';
import { AIM_MODES, MAX_BONUS_BOTS, MAX_HEAD_HITBOX, RANGE, STARTING_TARGETS } from './numbers.ts';
import { fire, holdFire, reload } from './shots.ts';
import { withRange, type Aim, type AimMode } from './state.ts';
import { advanceRange } from './pass-time.ts';

export {
	AIM_MODES,
	LANES,
	MAX_BONUS_BOTS,
	MAX_HEAD_HITBOX,
	RANGE,
	RANGE_HEIGHT,
	RANGE_WIDTH,
	STARTING_TARGETS,
} from './numbers.ts';
export type { Aim, AimMode, Point, RangeState, Target } from './state.ts';

export type RangeCommand =
	/**
	 * One shot. The rules decide what it hits, so the screen only says where it went. With an empty
	 * magazine it starts reloading instead.
	 */
	| { readonly type: 'shoot'; readonly aim: Aim }
	/**
	 * Starts or moves holding to fire. Null lets go. Send `shoot` for the press itself, because the
	 * first held shot comes a full interval later.
	 */
	| { readonly type: 'holdFire'; readonly aim: Aim | null }
	| { readonly type: 'reload' }
	/**
	 * The range screen sends this when it opens and when the player switches. `isTouch` only matters
	 * for five lanes, which work with keys and with taps.
	 */
	| { readonly type: 'setAimMode'; readonly mode: AimMode; readonly isTouch?: boolean }
	| { readonly type: 'buyAimUpgrade'; readonly aimUpgradeId: string };

export type RangeEvent =
	| {
			readonly type: 'targetHit';
			readonly targetId: number;
			readonly zone: 'body' | 'head';
			/** The plate or pair that this hit finished, which fills extra Focus. */
			readonly completes: 'plate' | 'pair' | null;
			/** What the hit really paid. 0 once the Focus bar pays more than the hits do. */
			readonly pay: Num;
			/** After this hit. */
			readonly streak: number;
			/** What this hit added to the Focus bar, from 0 to 1. 0 when the bar was already full. */
			readonly focusGain: number;
			/** The Focus bar right after this hit. */
			readonly focus: number;
	  }
	| { readonly type: 'shotMissed'; readonly aim: Aim };

/** While the player is out, there are no targets and shots are refused. */
export const rangeRules: FeatureRules<RangeCommand> = {
	commands: {
		shoot: (state, { aim }, rules) => fire(state, aim, rules),
		holdFire: (state, { aim }, { content }) => holdFire(state, aim, content),
		reload: (state, _, { content }) => reload(state, content),

		setAimMode: (state, { mode, isTouch = false }) => {
			const { range } = state.session;
			const device = { isTouch: mode === 'touch' || (mode === 'lanes' && isTouch) };
			if (mode === range.mode) return withRange(state, device);
			return withRange(state, { ...device, mode, targets: [], heldAim: null });
		},

		buyAimUpgrade: (state, { aimUpgradeId }, { content }) => {
			const { run } = state;
			const upgrade = content.aimUpgrades.get(aimUpgradeId);
			if (!upgrade) return 'unknown-id';
			if (upgrade.requires.some((id) => countOf(run.upgradeLevels, id) === 0)) return 'locked';
			const level = countOf(run.upgradeLevels, upgrade.id);
			if (upgrade.maxLevel !== undefined && level >= upgrade.maxLevel) return 'max-level';
			const price = aimUpgradePrice(state, upgrade);
			if (run.money.lt(price)) return 'too-expensive';
			return {
				...state,
				run: {
					...run,
					money: run.money.sub(price),
					upgradeLevels: { ...run.upgradeLevels, [upgrade.id]: level + 1 },
				},
			};
		},
	},

	onTick: advanceRange,
};

/** The share of team income that the Focus bar adds right now, up to `RANGE.maxFocusBonus`. */
export function focusBonus(state: GameState, content: Content): number {
	void content;
	return state.run.player.isIn ? state.session.range.focus * RANGE.maxFocusBonus : 0;
}

/**
 * What a body hit without a streak is worth. Cups don't raise it, but `incomeMultiplier` does. The
 * hit itself pays less once Focus income is higher, as `targetHit` shows.
 */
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

export const aimUpgradeModifiers = keepLatest(
	({ run }, content) => [content, run.upgradeLevels],
	(state, content): ActiveModifier[] =>
		[...content.aimUpgrades.values()].flatMap(({ id, modifiers }) => {
			const level = countOf(state.run.upgradeLevels, id);
			return level > 0 ? modifiers.map((modifier) => atLevel(modifier, level)) : [];
		}),
);

const TARGET_UNLOCKS: Readonly<Record<TargetType['id'], TreeUnlock | null>> = {
	standard: null,
	plate: 'plateTargets',
	pair: 'pairTargets',
	runner: 'runnerTargets',
};

/** How many targets this aim mode can show right now. A run starts with one. */
export function rangeTargetLimit(state: GameState, content: Content, mode: AimMode): number {
	const extra = Math.floor(modifiedNumber(state, content, 'extraTargets', 0));
	return Math.min(AIM_MODES[mode].maxTargets, STARTING_TARGETS + extra);
}

/** How much larger the headshot circle is, from 1 to 1.5. */
export function headHitboxScale(state: GameState, content: Content): number {
	const extra = Math.min(MAX_HEAD_HITBOX, modifiedNumber(state, content, 'headHitbox', 0));
	return 1 + extra;
}

/** Chance that a bot with a head is a bonus bot, from 0 to 0.25. */
export function bonusBotChance(state: GameState, content: Content): number {
	return Math.min(MAX_BONUS_BOTS, modifiedNumber(state, content, 'bonusBots', 0));
}

/**
 * First-run list grows with these milestones. An upgrade the player already bought always stays, and
 * later runs show every upgrade.
 */
export function isAimUpgradeShown(state: GameState, id: string): boolean {
	if (countOf(state.run.upgradeLevels, id) > 0) return true;
	if (state.permanent.ascensions > 0) return true;
	const bought = (other: string) => countOf(state.run.upgradeLevels, other) > 0;
	switch (id) {
		case 'hit-pay':
			return true;
		case 'extra-targets':
			return bought('hit-pay');
		case 'auto-reload':
			return bought('extra-targets');
		case 'forgiving-hitbox':
		case 'hold-to-fire':
			return bought('auto-reload');
		case 'bonus-bots':
			return Object.values(state.run.recruits).some((recruit) => recruit !== null);
		default:
			return true;
	}
}

/** The target types that can appear. Those without a content file never do. */
export function openTargetTypes(state: GameState, content: Content): TargetType[] {
	return [...content.targets.values()].filter(({ id }) => {
		const unlock = TARGET_UNLOCKS[id];
		return unlock === null || hasTreeUnlock(state, content, unlock);
	});
}
