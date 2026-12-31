/** Seconds a kill takes off the running cup. Body and head both count, and only while a cup runs. */
export const CUP_KILL_SECONDS = 0.5;

/** How the Coach plays. All of these are guesses, and most come from the pacing model. */
export const COACH = {
	/** He buys a case when it costs at most this many seconds of income. */
	caseSeconds: 45,
	/** Cases that he leaves in the shop while a Tour season runs, so that the player can buy its case. */
	stockLeftInSeason: 1,
	/** He buys Auto-Reload and the like once they are this cheap, even while nobody shoots. */
	toolSeconds: 1,
	/** Where the Focus bar settles for a typical player, from 0 to 1. */
	usualFocus: 0.8,
	/** Keeps a tick short after a jump in money. The rest follows in the next seconds. */
	purchasesPerSecond: 100,
	/**
	 * Training that costs at most this share of the cash is almost free. Cash keeps about 15 digits, so
	 * paying it changes nothing. A larger share could delay a cup or a purchase that raises income.
	 */
	almostFreeShare: 1e-16,
} as const;
