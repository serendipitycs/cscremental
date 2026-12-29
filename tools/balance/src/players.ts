/**
 * How well someone aims. The same guesses as in the model behind the design, and as in the test of the
 * Focus bar in `packages/sim`.
 */
export interface AimSkill {
	/** When clicking for each shot. */
	readonly shotsPerSecond: number;
	/**
	 * Holds to fire once that is unlocked. Its fixed rate is too fast for a beginner's aim and too slow
	 * for an expert, so they keep clicking, faster by as much as the fire rate rises.
	 */
	readonly holds: boolean;
	/** The part of shots that hit. */
	readonly accuracy: number;
	/** The part of hits that are headshots. */
	readonly headshots: number;
	/** The part of the time spent shooting. The rest goes to looking around and buying things. */
	readonly attention: number;
}

export interface Player {
	readonly skill: AimSkill;
	/**
	 * When they stop shooting for good. From then on, the Coach also does the buying, once he is there.
	 * `fullTeam` is the moment that subbing out unlocks, and a number is a minute.
	 */
	readonly stopsAiming: 'never' | 'fullTeam' | number;
	/** Keeps the Focus bar full while aiming, which nobody can. For the limit on active play. */
	readonly alwaysFullFocus?: boolean;
}

const typical: AimSkill = {
	shotsPerSecond: 1.4,
	holds: true,
	accuracy: 0.85,
	headshots: 0.35,
	attention: 0.8,
};

/**
 * They send the same commands as a person and see no more than a person does. They always buy what
 * pays off best and never stop to think, so expect real players to be slower.
 */
export const PLAYERS = {
	beginner: {
		skill: { shotsPerSecond: 1, holds: false, accuracy: 0.7, headshots: 0.2, attention: 0.7 },
		stopsAiming: 'never',
	},
	typical: { skill: typical, stopsAiming: 'never' },
	expert: {
		skill: { shotsPerSecond: 2, holds: false, accuracy: 0.95, headshots: 0.6, attention: 0.9 },
		stopsAiming: 'never',
	},
	/** Needs to aim like everyone else until the first team is full. */
	idle: { skill: typical, stopsAiming: 'fullTeam' },
} as const satisfies Record<string, Player>;

export type PlayerName = keyof typeof PLAYERS;
