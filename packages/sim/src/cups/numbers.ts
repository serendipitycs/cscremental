/** How the Coach plays. All of these are guesses, and most come from the pacing model. */
export const COACH = {
	/** He buys a case when it costs at most this many seconds of income. */
	caseSeconds: 45,
	/** He buys an aim upgrade this cheap even while nobody shoots, so the range stays ready. */
	toolSeconds: 1,
	/** He leaves cases for the player to open, until they have done nothing for this long. */
	opensCasesAfterSeconds: 60,
	/** Keeps a tick short after a jump in money. The rest follows in the next seconds. */
	purchasesPerSecond: 100,
} as const;
