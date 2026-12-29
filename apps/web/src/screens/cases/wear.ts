/** Decimals the player sees. The game stores six. */
export const WEAR_DIGITS = 4;

/** Cuts the number off instead of rounding it, so 0.049999 never reads 0.0500 and still says Factory New. */
export function formatWear(wear: number): string {
	return wear.toFixed(6).slice(0, 2 + WEAR_DIGITS);
}

/** Where the wear can still be once the player has seen this many decimals. */
export function wearRange(wear: number, digits: number): { from: number; to: number } {
	const from = digits === 0 ? 0 : Number(formatWear(wear).slice(0, 2 + digits));
	return { from, to: Math.min(from + 10 ** -digits, 1) };
}
