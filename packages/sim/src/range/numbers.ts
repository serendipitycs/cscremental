/**
 * Numbers of the aim range that no content file holds. Fire rate and pay per hit start here, and aim
 * upgrades raise them.
 */
export const RANGE = {
	/** Money for a body hit before any upgrade. */
	bodyPay: 1,
	headshotMultiplier: 2,
	/** Extra pay for each hit in a row, up to `maxStreak` hits. */
	streakBonus: 0.025,
	maxStreak: 20,
	/** What a miss leaves of the streak. */
	missKeeps: 0.5,
	magazineSize: 10,
	reloadSeconds: 2,
	/** Shots per second while holding to fire, before any upgrade. */
	fireRate: 1.4,
	/** Counts every hit a target needs, so an auto-clicker gains little. */
	maxHitsPerSecond: 2.5,
	/** What a full Focus bar adds to team income. Nothing may raise this. */
	maxFocusBonus: 0.5,
	/** The player counts as shooting for this long after a shot. */
	shootingSeconds: 3,
} as const;

/** Range units, which the screen scales to any size. (0, 0) is the top left corner. */
export const RANGE_WIDTH = 160;
export const RANGE_HEIGHT = 100;
/** For keys 1 to 5. */
export const LANES = 5;
