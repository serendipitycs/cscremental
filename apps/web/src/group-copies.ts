import type { OwnedCopy, Stars } from '@cscremental/sim';

export interface CopyGroup {
	readonly itemId: string;
	readonly stars: Stars;
	readonly count: number;
}

/** Counts copies that look the same to the player, so a long inventory stays a short list. */
export function groupCopies(copies: readonly OwnedCopy[]): CopyGroup[] {
	const groups = new Map<string, CopyGroup>();
	for (const { itemId, stars } of copies) {
		const key = `${itemId}/${stars}`;
		groups.set(key, { itemId, stars, count: (groups.get(key)?.count ?? 0) + 1 });
	}
	return [...groups.values()];
}
