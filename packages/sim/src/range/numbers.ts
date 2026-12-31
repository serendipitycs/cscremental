/**
 * Numbers of the aim range that no content file holds. Fire rate and pay per hit start here, and aim
 * upgrades raise them.
 */
export const RANGE = {
	/** Money for a body hit before any upgrade. */
	bodyPay: 1,
	headshotMultiplier: 2,
	/** What a bonus bot pays and fills, on top of the usual headshot and streak. */
	bonusBotMultiplier: 2,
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
	/** What a body hit without a streak adds to the Focus bar. Pay and Focus get the same bonuses. */
	focusPerHit: 0.025,
	/**
	 * What the last hit on a plate fills, in body hits. With only a headshot's worth, plates would fill
	 * less than the standard targets they replace, because they have no head to aim for.
	 */
	plateLastHit: 3,
	/**
	 * What a full bar loses per second. A half full bar loses a quarter of it, because the loss follows
	 * the square of the bar. That gives the levels of the pacing model: about 50% for a beginner, 80%
	 * for a typical player and a full bar for an expert.
	 */
	focusLoss: 0.09,
	/** The least the bar loses per second once the player stops shooting, so that it empties. */
	idleFocusLoss: 0.05,
	/** The player counts as shooting for this long after a shot. */
	shootingSeconds: 3,
	/** Between a target and the edge of the range. */
	edgeGap: 2,
} as const;

/** What each way to aim changes. Pay per hit is the same for all. */
export const AIM_MODES = {
	mouse: { targetScale: 1, margin: 0, gap: 2, maxTargets: 5 },
	/** `margin` is how far outside a target a tap still counts as a body hit. */
	touch: { targetScale: 1.5, margin: 3, gap: 6, maxTargets: 3 },
	/** Some lanes always stay empty, so pressing any key isn't enough. */
	lanes: { targetScale: 1, margin: 0, gap: 0, maxTargets: 3 },
} as const;

/** A run starts with one target. The extra-targets upgrade fills the rest. */
export const STARTING_TARGETS = 1;

/** The most Hitbox adds to the head radius. */
export const MAX_HEAD_HITBOX = 0.5;

/** The most Bonus replaces of the bots that have a head. */
export const MAX_BONUS_BOTS = 0.25;

/** Range units, which the screen scales to any size. (0, 0) is the top left corner. */
export const RANGE_WIDTH = 160;
export const RANGE_HEIGHT = 100;
/** For keys 1 to 5. */
export const LANES = 5;
/** Above the other targets, because a runner passes through lanes that have one. */
export const LANE_RUNNER_Y = 26;
