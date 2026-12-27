import type { Rarity } from '@cscremental/content';

export interface Rank {
	readonly id: 'rookie' | 'regular' | 'contender' | 'star' | 'legend';
	readonly name: string;
	/** The Caliber at which it starts. */
	readonly caliber: number;
	/** The best rarity a recruit of this rank uses at full strength. */
	readonly rarity: Rarity;
}

/** Lowest first. */
export const RANKS: readonly [Rank, ...Rank[]] = [
	{ id: 'rookie', name: 'Rookie', caliber: 1000, rarity: 'blue' },
	{ id: 'regular', name: 'Regular', caliber: 1100, rarity: 'purple' },
	{ id: 'contender', name: 'Contender', caliber: 1200, rarity: 'pink' },
	{ id: 'star', name: 'Star', caliber: 1350, rarity: 'red' },
	{ id: 'legend', name: 'Legend', caliber: 1500, rarity: 'gold' },
];

/** Caliber of a new recruit. */
export const START_CALIBER = 1000;
/** How many recruits a seat offers. */
export const OFFERS_PER_SEAT = 3;
