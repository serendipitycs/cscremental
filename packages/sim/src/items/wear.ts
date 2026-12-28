/** Best first. Each band ends just below its limit, and the next one starts there. */
export const WEAR_BANDS = [
	{ name: 'Mint', limit: 0.05 },
	{ name: 'Clean', limit: 0.2 },
	{ name: 'Handled', limit: 0.5 },
	{ name: 'Scuffed', limit: 0.8 },
	{ name: 'Battered', limit: 1 },
] as const;

export type WearBand = (typeof WEAR_BANDS)[number]['name'];

/** Only a name for the player. The rules use the exact wear. */
export function wearBand(wear: number): WearBand {
	return WEAR_BANDS.find(({ limit }) => wear < limit)?.name ?? 'Battered';
}
