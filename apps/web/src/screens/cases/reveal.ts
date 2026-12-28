import type { Rarity } from '@cscremental/content';
import { RARITIES } from '@cscremental/sim';
import { WEAR_DIGITS } from './wear.ts';

/** One moment of an opening. `ms` is how long it lasts. */
export type RevealStep =
	/** `lit` lamps are on, one for each rarity from blue up. The climb ends at the drop's rarity. */
	| { readonly phase: 'climb'; readonly lit: number; readonly ms: number }
	| { readonly phase: 'open'; readonly ms: number }
	| { readonly phase: 'item'; readonly ms: number }
	/** `digits` decimals of the wear are known. */
	| { readonly phase: 'wear'; readonly digits: number; readonly ms: number }
	| { readonly phase: 'done' };

/** Each lamp holds longer than the one before, so a rare drop builds up and a common one is quick. */
const CLIMB_MS = [350, 300, 420, 560, 740, 1000];
const OPEN_MS = [420, 460, 560, 680, 800];
const ITEM_MS = [450, 500, 700, 900, 1200];
/** The first digit tells the most, so it gets the most time. */
const WEAR_MS = [350, 420, 260, 200, 350];

/** 0 for blue up to 4 for gold. */
export const rarityRank = (rarity: Rarity): number => RARITIES.indexOf(rarity);

/** An opening of several cases climbs to the best drop and then shows a summary instead of one item. */
export function revealSteps(best: Rarity, copies: number): RevealStep[] {
	const rank = rarityRank(best);
	const climb = CLIMB_MS.slice(0, rank + 2).map(
		(ms, lit) => ({ phase: 'climb', lit, ms }) as const,
	);
	const open = { phase: 'open', ms: OPEN_MS[rank]! } as const;
	if (copies > 1) return [...climb, open, { phase: 'done' }];
	return [
		...climb,
		open,
		{ phase: 'item', ms: ITEM_MS[rank]! },
		...Array.from(
			{ length: WEAR_DIGITS + 1 },
			(_, digits) => ({ phase: 'wear', digits, ms: WEAR_MS[digits]! }) as const,
		),
		{ phase: 'done' },
	];
}
