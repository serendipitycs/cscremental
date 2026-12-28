/** Paid for the circuit number reached, so finishing circuit 73 pays 73 times this. */
export const RENOWN_PER_CIRCUIT = 10;

/**
 * After the first run, ascending pays nothing until the run has been played for `startSeconds`. The
 * payout then grows evenly and is complete at `fullSeconds`. Without this, the fastest way to
 * progress would be to ascend every few minutes.
 */
export const RENOWN_BUILD_UP = { startSeconds: 10 * 60, fullSeconds: 30 * 60 } as const;
