import type { Aim, GameEvent, Num, Point, Target } from '@cscremental/sim';
import { pointOf } from './aim.ts';

/** What a hit gave. Once the team earns most of the money, hits fill the Focus bar and pay nothing. */
export type Reward =
	| { readonly kind: 'pay'; readonly pay: Num }
	| { readonly kind: 'focus'; readonly gain: number }
	| { readonly kind: 'fullFocus' };

/** Anything less would read as +0.00. */
const LEAST_PAY = 0.01;

/** What a shot did, shown for a moment at the place it went. */
export type Impact =
	| {
			readonly kind: 'hit';
			readonly at: Point;
			readonly zone: 'body' | 'head';
			readonly reward: Reward;
			readonly target: Target;
			/** False for a target that takes more hits. */
			readonly falls: boolean;
	  }
	| { readonly kind: 'miss'; readonly at: Point };

/**
 * Events name a target that is already gone from the new state, so `seen` has the targets from just
 * before. Returns null for other events, and for a target that came and went between two frames.
 */
export function impactOf(
	event: GameEvent,
	seen: readonly Target[],
	lastAim: Aim | null,
): Impact | null {
	if (event.type === 'shotMissed') return { kind: 'miss', at: pointOf(event.aim) };
	if (event.type !== 'targetHit') return null;

	const target = seen.find(({ id }) => id === event.targetId);
	if (!target) return null;
	const { zone } = event;
	const center = zone === 'head' && target.head ? target.head.center : target.body;
	const isNear =
		lastAim !== null &&
		'x' in lastAim &&
		Math.hypot(lastAim.x - center.x, lastAim.y - center.y) < target.bodyRadius * 2;
	return {
		kind: 'hit',
		at: isNear ? lastAim : center,
		zone,
		reward: rewardOf(event),
		target,
		falls: target.hitsLeft <= 1,
	};
}

function rewardOf({ pay, focusGain, focus }: Extract<GameEvent, { type: 'targetHit' }>): Reward {
	if (pay.gte(LEAST_PAY)) return { kind: 'pay', pay };
	return focus >= 1 ? { kind: 'fullFocus' } : { kind: 'focus', gain: focusGain };
}
