import { modifiedNumber } from '../modifiers.ts';
import type { Rules } from '../rules.ts';
import type { GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { hasAimUnlock, isShooting } from './index.ts';
import { RANGE } from './numbers.ts';
import { fire } from './shots.ts';
import { spawnTarget } from './spawn.ts';
import { withRange, type RangeState, type Target } from './state.ts';
import { moveTarget } from './targets/runner.ts';

/**
 * Held shots come before targets move and before new ones appear. The player aims at what the screen
 * shows, and a runner's step is wider than its head.
 */
export function advanceRange(state: GameState, rules: Rules): GameState {
	const { range } = state.session;
	const { isIn } = state.run.player;
	const next = withRange(state, {
		...loadMagazine(state, rules),
		targets: isIn
			? range.targets.filter(({ ageTicks, lifeTicks }) => ageTicks + 1 < lifeTicks).map(ageTarget)
			: [],
		heldAim: isIn ? range.heldAim : null,
		spawnTicksLeft: Math.max(range.spawnTicksLeft - 1, 0),
		focus: Math.max(range.focus - focusLoss(state) / TICKS_PER_SECOND, 0),
		ticksSinceShot: range.ticksSinceShot + 1,
		focusTicksOwed: Math.min(range.focusTicksOwed + 1, RANGE.shootingSeconds * TICKS_PER_SECOND),
	});
	if (!isIn) return next;
	const fired = keepFiring(next, rules);
	const moved = withRange(fired, { targets: fired.session.range.targets.map(moveTarget) });
	return withRange(moved, spawnTarget(moved, rules.content));
}

function ageTarget(target: Target): Target {
	const { partnerHit } = target;
	return {
		...target,
		ageTicks: target.ageTicks + 1,
		partnerHit: partnerHit?.ticksLeft
			? { ...partnerHit, ticksLeft: partnerHit.ticksLeft - 1 }
			: null,
	};
}

function loadMagazine(
	state: GameState,
	{ content }: Rules,
): Pick<RangeState, 'ammo' | 'reloadTicksLeft'> {
	const { ammo, reloadTicksLeft } = state.session.range;
	if (ammo > 0 && reloadTicksLeft === null) return { ammo, reloadTicksLeft };
	// Auto-reload can arrive in the middle of a reload.
	if (reloadTicksLeft === 1 || hasAimUnlock(state, content, 'autoReload')) {
		return { ammo: RANGE.magazineSize, reloadTicksLeft: null };
	}
	return { ammo, reloadTicksLeft: reloadTicksLeft === null ? null : reloadTicksLeft - 1 };
}

/** Per second. */
function focusLoss(state: GameState): number {
	const loss = RANGE.focusLoss * state.session.range.focus ** 2;
	return isShooting(state) ? loss : Math.max(loss, RANGE.idleFocusLoss);
}

function keepFiring(state: GameState, rules: Rules): GameState {
	const { heldAim, holdProgress } = state.session.range;
	if (!heldAim || !hasAimUnlock(state, rules.content, 'holdToFire')) return state;
	const rate = modifiedNumber(state, rules.content, 'fireRate', RANGE.fireRate);
	const progress = holdProgress + rate / TICKS_PER_SECOND;
	if (progress < 1) return withRange(state, { holdProgress: progress });
	const fired = fire(state, heldAim, rules);
	// Keeps the remainder, or rates that don't divide evenly into ticks would be too slow.
	return withRange(typeof fired === 'string' ? state : fired, { holdProgress: progress % 1 });
}
