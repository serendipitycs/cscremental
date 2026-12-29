import type { Aim, GameEvent, Num, Point, Target } from '@cscremental/sim';
import { pointOf } from './aim.ts';

/** What a hit gave. Pay and Focus are both kept, so the screen can show them together. */
export interface Reward {
	readonly pay: Num;
	readonly focusGain: number;
	readonly focus: number;
}

/** Anything less would read as +0.00. */
export const LEAST_PAY = 0.01;

/** What a shot did, shown for a moment at the place it went. */
export type Impact =
	| {
			readonly kind: 'hit';
			readonly at: Point;
			/** `head` also for a hit that finished a plate or a pair. */
			readonly zone: 'body' | 'head';
			readonly reward: Reward;
			readonly target: Target;
			/** False for a target that takes more hits. */
			readonly falls: boolean;
			/** This hit completed a pair, so its reward includes what the first one missed. */
			readonly isPair: boolean;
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
	const { zone, completes } = event;
	const center = zone === 'head' && target.head ? target.head.center : target.body;
	const isNear =
		lastAim !== null &&
		'x' in lastAim &&
		Math.hypot(lastAim.x - center.x, lastAim.y - center.y) < target.bodyRadius * 2;
	return {
		kind: 'hit',
		at: isNear ? lastAim : center,
		zone: completes ? 'head' : zone,
		reward: { pay: event.pay, focusGain: event.focusGain, focus: event.focus },
		target,
		// `seen` can be a hit behind, but the event knows when a plate falls.
		falls: target.type !== 'plate' || completes === 'plate',
		isPair: completes === 'pair',
	};
}
