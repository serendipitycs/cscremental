export interface WearBand {
	readonly name: string;
	/** The band holds every wear under this one that no earlier band holds. */
	readonly below: number;
}

/** Best first. */
export const WEAR_BANDS: readonly [WearBand, ...WearBand[]] = [
	{ name: 'Mint', below: 0.05 },
	{ name: 'Clean', below: 0.2 },
	{ name: 'Handled', below: 0.5 },
	{ name: 'Scuffed', below: 0.8 },
	{ name: 'Battered', below: Infinity },
];

export function wearBand(wear: number): string {
	return (WEAR_BANDS.find(({ below }) => wear < below) ?? WEAR_BANDS[0]).name;
}

/**
 * Four digits, always rounded down. Rounding up would show 0.049996 as 0.0500, which looks like the
 * next band.
 */
export function wearText(wear: number): string {
	const sixDigits = Math.round(wear * 1e6);
	return (Math.floor(sixDigits / 100) / 1e4).toFixed(4);
}
