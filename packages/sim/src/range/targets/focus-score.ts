import type { Content } from '@cscremental/content';
import { TICKS_PER_SECOND } from '../../time.ts';
import { RANGE } from '../numbers.ts';
import type { Target } from '../state.ts';

export interface FocusScore {
	/** What the hit fills, counted in body hits. */
	readonly score: number;
	/** What the hit finished. That fills extra Focus, wherever the hit landed. */
	readonly completes: 'plate' | 'pair' | null;
	/** For the other half of a pair, if this was the first hit of the two. */
	readonly partnerHit: Target['partnerHit'];
}

/**
 * What a hit is worth for Focus. Only Focus, because extra money would let active players get further
 * ahead of idle ones than a full bar does. `streakBonus` is the multiplier from the streak.
 */
export function focusScore(
	target: Target,
	zone: 'body' | 'head',
	streakBonus: number,
	isTouch: boolean,
	content: Content,
): FocusScore {
	const type = content.targets.get(target.type);
	const asHeadshot = RANGE.headshotMultiplier * streakBonus;
	const bonus = target.bonus ? RANGE.bonusBotMultiplier : 1;
	const score = (zone === 'head' ? asHeadshot : streakBonus) * bonus;

	if (type?.id === 'plate' && target.hitsLeft <= 1) {
		return { score: RANGE.plateLastHit * streakBonus, completes: 'plate', partnerHit: null };
	}
	if (type?.id === 'pair') {
		if (target.partnerHit) {
			const { missingScore } = target.partnerHit;
			return {
				score: asHeadshot * bonus + missingScore,
				completes: 'pair',
				partnerHit: null,
			};
		}
		const seconds = isTouch ? type.touchWindowSeconds : type.windowSeconds;
		const ticksLeft = Math.round(seconds * TICKS_PER_SECOND);
		return {
			score,
			completes: null,
			partnerHit: { ticksLeft, missingScore: asHeadshot * bonus - score },
		};
	}
	const multiplier = type?.id === 'runner' ? type.focusMultiplier : 1;
	return { score: score * multiplier, completes: null, partnerHit: null };
}
