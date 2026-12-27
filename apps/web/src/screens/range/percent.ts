/** One decimal below 10%, because a hit adds only a few percent to the Focus bar. */
export function percent(share: number): string {
	const value = share * 100;
	return `${value < 10 ? Number(value.toFixed(1)) : Math.round(value)}%`;
}
