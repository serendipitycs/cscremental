/**
 * The endless circuits, which start with Circuit 2. All of these are guesses from the pacing model.
 * With each circuit, fees rise 16 times but income only 8 x 1.5 = 12 times. So each one needs a third
 * more power from items and the tree than the one before.
 */
export const CIRCUITS = {
	/** Entry fees rise this much with each circuit after the Championship, and case prices with them. */
	feeGrowth: 16,
	/** How much more each income source earns than the one before. */
	incomeGrowth: 8,
	/** What each finished circuit multiplies team income by, for the rest of the run. */
	incomeMultiplier: 1.5,
	cupSeconds: 60,
} as const;

/** Winning a circuit opens its income source, which is priced for that level. */
export const SOURCES = {
	/** The price of the first level, as a share of the circuit's entry fee. */
	feeShare: 0.02,
	/** How long the first source takes to earn its price back, with only the bonuses for cups. */
	paybackSeconds: 100,
	costGrowth: 1.15,
	milestones: [10, 25, 50, 75, 100, 150, 200].map((level) => ({ level, multiplier: 2 })),
	/** Only the newest ones are for sale. Those before them add less than a thousandth. */
	open: 6,
	/**
	 * What a placed team gets for free: this many levels of the three sources before the newest, and one
	 * level of the newest.
	 */
	start: { count: 3, levels: 25 },
} as const;

/** How many circuits below the one that its power matches a team is placed. */
export const PLACEMENT = {
	/** While the team climbs, so that the way up is quick. */
	climbing: 16,
	/** Once everyone has the top rank, so that the last circuits are a real fight. */
	topRank: 6,
	/**
	 * A team with less power than this many circuits need plays the cups of Circuit 1 again. With 4, as
	 * in the pacing model, the weakest placed teams took over two hours to reach the top rank.
	 */
	minPower: 12,
} as const;
