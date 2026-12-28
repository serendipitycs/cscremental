/** From the approved design. The length of a season and its track are in the content. */
export const TOURS = {
	contractsPerDay: 3,
	/** At most this many of a day's contracts need aiming. */
	aimingPerDay: 1,
	/** Daily contracts that can wait at once. More days away add nothing. */
	maxWaiting: 6,
	/** Before anything that shortens cups. */
	cupSeconds: 3 * 60,
	/**
	 * Part of the fee for the current circuit's cup. With the whole fee, a contract late in a run set
	 * strong teams back by 10 minutes or more, and many couldn't afford to enter at all.
	 */
	cupFeeShare: 0.25,
	marksPerContract: 1,
	marksPerWeekly: 5,
	marksPerTier: 3,
	/** Marks for each further case, once the track is finished and between seasons. */
	marksPerCase: 6,
} as const;
