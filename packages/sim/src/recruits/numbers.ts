import type { Alias, Rarity } from '@cscremental/content';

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

/** Where the team's Caliber starts in every run. */
export const START_CALIBER = 1000;

/** The Elo formula behind the Caliber gained per cup. A gain nears `maxGain` for a hard cup. */
export const ELO = {
	maxGain: 100,
	/** An opponent this much stronger makes the odds of winning ten times worse. */
	scale: 400,
	/** How much stronger the opponents get with every cup won in the run. */
	opponentGain: 100,
} as const;

/** How many recruits a seat offers. */
export const OFFERS_PER_SEAT = 3;
/** How often an alias is offered, by how well known it is. */
export const TIER_WEIGHTS: Readonly<Record<Alias['tier'], number>> = { 1: 3, 2: 2, 3: 1 };
/** The Coach signs a new team when nobody has done anything for this long. */
export const COACH_WAIT_SECONDS = 10;
/** The player is taken out after this long without a shot. */
export const SUB_OUT_SECONDS = 60;
