/** Best first. Each band ends just below its limit, and the next one starts there. */
export const WEAR_BANDS = [
	{ name: 'Factory New', limit: 0.05 },
	{ name: 'Minimal Wear', limit: 0.2 },
	{ name: 'Field-Tested', limit: 0.5 },
	{ name: 'Well-Worn', limit: 0.8 },
	{ name: 'Battle-Scarred', limit: 1 },
] as const;

export type WearBand = (typeof WEAR_BANDS)[number]['name'];

/** Only a name for the player. The rules use the exact wear. */
export function wearBand(wear: number): WearBand {
	return WEAR_BANDS.find(({ limit }) => wear < limit)?.name ?? 'Battle-Scarred';
}
