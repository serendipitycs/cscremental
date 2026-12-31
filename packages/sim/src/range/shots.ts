import type { Content } from '@cscremental/content';
import { incomePerSecond } from '../income.ts';
import { modifiedNumber } from '../modifiers.ts';
import { num, type Num } from '../num.ts';
import type { Refusal, Rules } from '../rules.ts';
import type { GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { bodyHitPay, hasAimUnlock, headHitboxScale } from './index.ts';
import { AIM_MODES, LANES, RANGE, RANGE_WIDTH } from './numbers.ts';
import {
	withRange,
	type Aim,
	type AimMode,
	type Point,
	type RangeState,
	type Target,
} from './state.ts';
import { focusScore } from './targets/focus-score.ts';

interface Hit {
	readonly target: Target;
	readonly zone: 'body' | 'head';
}

/** One shot, by hand or while holding to fire. */
export function fire(state: GameState, aim: Aim, { content, emit }: Rules): GameState | Refusal {
	const { range } = state.session;
	if (!state.run.player.isIn || !isPossible(aim, range)) return 'unavailable';
	if (range.reloadTicksLeft !== null) return 'unavailable';
	if (range.ammo === 0) return reload(state, content);

	const ammo = range.ammo - 1;
	const shot = withRange(state, {
		ammo: ammo === 0 && hasAimUnlock(state, content, 'autoReload') ? RANGE.magazineSize : ammo,
		holdProgress: 0,
		ticksSinceShot: 0,
	});

	const hit = findHit(aim, range, content, headHitboxScale(state, content));
	if (!hit) {
		emit({ type: 'shotMissed', aim });
		return withRange(shot, { streak: Math.floor(range.streak * RANGE.missKeeps) });
	}

	const { target, zone } = hit;
	const streakBonus = 1 + RANGE.streakBonus * range.streak;
	const { pay, focusTicksOwed } = hitPay(
		state,
		content,
		(zone === 'head' ? RANGE.headshotMultiplier : 1) *
			streakBonus *
			(target.bonus ? RANGE.bonusBotMultiplier : 1),
	);
	const { score, completes, partnerHit } = focusScore(
		target,
		zone,
		streakBonus,
		range.isTouch,
		content,
	);
	const streak = Math.min(range.streak + 1, RANGE.maxStreak);
	const gain = modifiedNumber(state, content, 'focusGain', RANGE.focusPerHit) * score;
	const focus = Math.min(range.focus + gain, 1);
	const focusGain = focus - range.focus;
	emit({ type: 'targetHit', targetId: target.id, zone, completes, pay, streak, focusGain, focus });

	const next = withRange(shot, {
		targets: range.targets.flatMap((other) => {
			if (other.id === target.partnerId) return [{ ...other, partnerHit }];
			if (other.id !== target.id) return [other];
			return other.hitsLeft > 1 ? [{ ...other, hitsLeft: other.hitsLeft - 1 }] : [];
		}),
		streak,
		focus,
		focusTicksOwed,
	});
	return { ...next, run: { ...next.run, money: next.run.money.add(pay) } };
}

export function holdFire(state: GameState, aim: Aim | null, content: Content): GameState | Refusal {
	const { range } = state.session;
	if (aim === null) return withRange(state, { heldAim: null });
	if (!hasAimUnlock(state, content, 'holdToFire')) return 'locked';
	if (!state.run.player.isIn || !isPossible(aim, range)) return 'unavailable';
	return withRange(state, {
		heldAim: aim,
		holdProgress: range.heldAim === null ? 0 : range.holdProgress,
	});
}

export function reload(state: GameState, content: Content): GameState | Refusal {
	const { ammo, reloadTicksLeft } = state.session.range;
	if (!state.run.player.isIn || reloadTicksLeft !== null) return 'unavailable';
	if (ammo === RANGE.magazineSize) return 'unavailable';
	if (hasAimUnlock(state, content, 'autoReload')) {
		return withRange(state, { ammo: RANGE.magazineSize });
	}
	return withRange(state, { reloadTicksLeft: RANGE.reloadSeconds * TICKS_PER_SECOND });
}

/**
 * Range pay turns into a share of team income as the team grows. So a hit only pays what it is worth
 * beyond the Focus income so far, and the player gets the higher of the two, not both. What one hit
 * can't cover is left for the next, or hitting several targets at once would pay extra.
 */
function hitPay(
	state: GameState,
	content: Content,
	score: number,
): Pick<RangeState, 'focusTicksOwed'> & { readonly pay: Num } {
	const { focusTicksOwed } = state.session.range;
	const worth = bodyHitPay(state, content).mul(score);
	const focusPerTick = incomePerSecond(state, content).focus.div(TICKS_PER_SECOND);
	const owed = focusPerTick.mul(focusTicksOwed);
	if (worth.gte(owed)) return { pay: worth.sub(owed), focusTicksOwed: 0 };
	// Always less than `focusTicksOwed`, so it fits in a JavaScript number.
	const covered = worth.div(focusPerTick).toNumber();
	return { pay: num(0), focusTicksOwed: focusTicksOwed - covered };
}

/** A lane only means something in lane mode. A point always does. */
function isPossible(aim: Aim, { mode }: RangeState): boolean {
	if ('lane' in aim) {
		return mode === 'lanes' && Number.isInteger(aim.lane) && aim.lane >= 0 && aim.lane < LANES;
	}
	return Number.isFinite(aim.x) && Number.isFinite(aim.y);
}

function findHit(
	aim: Aim,
	{ mode, targets }: RangeState,
	content: Content,
	headScale: number,
): Hit | null {
	if (mode === 'lanes') {
		const lane = 'lane' in aim ? aim.lane : Math.floor((aim.x / RANGE_WIDTH) * LANES);
		const inLane = targets.filter((other) => other.lane === lane);
		// A runner is gone from the lane first, so it goes before one that stands still.
		const target = inLane.find(({ speed }) => speed !== 0) ?? inLane[0];
		return target ? { target, zone: 'body' } : null;
	}
	if ('lane' in aim) return null;

	let nearest: Hit | null = null;
	let shortest = Infinity;
	// Those that stand still come first, because their place is exact.
	const stillFirst = targets.toSorted((a, b) => Math.abs(a.speed) - Math.abs(b.speed));
	for (const target of stillFirst) {
		const shot = againstMotion(aim, target);
		const toBody = distance(shot, target.body) - target.bodyRadius;
		const toHead = target.head
			? distance(shot, target.head.center) - target.head.radius * headScale
			: Number.POSITIVE_INFINITY;
		const outside = Math.max(Math.min(toBody, toHead), 0);
		if (outside > marginOf(target, mode, content) || outside >= shortest) continue;
		nearest = { target, zone: toHead <= 0 ? 'head' : 'body' };
		shortest = outside;
	}
	return nearest;
}

/**
 * The screen moves a runner smoothly from half a step behind its place here to half a step ahead, and
 * shows that a frame or two late. So a shot counts wherever the runner was between one step behind and
 * half a step ahead. This moves the shot by as much as the runner may have moved.
 */
function againstMotion(aim: Point, { body, speed }: Target): Point {
	const step = speed / TICKS_PER_SECOND;
	const [behind, ahead] = [-step, step / 2];
	const least = Math.min(behind, ahead);
	const most = Math.max(behind, ahead);
	return { x: aim.x - Math.min(Math.max(aim.x - body.x, least), most), y: aim.y };
}

/** How far outside a target a shot still counts as a body hit. */
function marginOf(target: Target, mode: AimMode, content: Content): number {
	const type = content.targets.get(target.type);
	return mode === 'touch' && type?.id === 'runner' ? type.touchMargin : AIM_MODES[mode].margin;
}

function distance(a: Point, b: Point): number {
	return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}
