/**
 * Four digits, always rounded down. Rounding up would show 0.049996 as 0.0500, which looks like the
 * next band.
 */
export function wearText(wear: number): string {
	const sixDigits = Math.round(wear * 1e6);
	return (Math.floor(sixDigits / 100) / 1e4).toFixed(4);
}
