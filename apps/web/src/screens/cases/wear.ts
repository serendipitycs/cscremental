/** From best to worst. Each band ends just below its limit. */
export const WEAR_BANDS = [
	{ name: 'Mint', limit: 0.05 },
	{ name: 'Clean', limit: 0.2 },
	{ name: 'Handled', limit: 0.5 },
	{ name: 'Scuffed', limit: 0.8 },
	{ name: 'Battered', limit: 1 },
] as const;

export type WearBand = (typeof WEAR_BANDS)[number]['name'];

/** Decimals the player sees. The game stores six. */
export const WEAR_DIGITS = 4;

export function wearBand(wear: number): WearBand {
	return WEAR_BANDS.find(({ limit }) => wear < limit)?.name ?? 'Battered';
}

/** Cuts the number off instead of rounding it, so 0.049999 never reads 0.0500 and still says Mint. */
export function formatWear(wear: number): string {
	return wear.toFixed(6).slice(0, 2 + WEAR_DIGITS);
}

/** Where the wear can still be once the player has seen this many decimals. */
export function wearRange(wear: number, digits: number): { from: number; to: number } {
	const from = digits === 0 ? 0 : Number(formatWear(wear).slice(0, 2 + digits));
	return { from, to: Math.min(from + 10 ** -digits, 1) };
}
