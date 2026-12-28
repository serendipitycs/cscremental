import type { ReactNode } from 'react';
import { BLADES } from './blades.tsx';
import { EMBLEMS } from './emblems.tsx';
import { GLOVES } from './gloves.tsx';
import { LONG_NOON_ITEMS } from '../tours/long-noon-items.tsx';
import './items.css';
import { PRIMARIES } from './primaries.tsx';
import { SIDEARMS } from './sidearms.tsx';

/**
 * Original drawings on a 64 by 64 grid, by item ID. They must not use `id` attributes, such as for
 * gradients, because one page shows the same icon many times.
 */
export const ITEM_ART: Readonly<Record<string, ReactNode>> = {
	...SIDEARMS,
	...PRIMARIES,
	...GLOVES,
	...BLADES,
	...EMBLEMS,
	...LONG_NOON_ITEMS,
};

/** A closed box, for an item that has no drawing yet. */
const NO_ART = (
	<>
		<path className="art-main" d="M32 6 55 19 32 32 9 19z" />
		<path className="art-deep" d="M9 19 32 32V58L9 45z" />
		<path className="art-lit" d="M55 19 32 32V58L55 45z" />
	</>
);

/**
 * Only the picture, without a rarity cue. It needs `rarity-<name>` on an element around it, and the
 * item's name beside it, because screen readers skip it.
 */
export function ItemIcon({ itemId }: { itemId: string }) {
	return (
		<svg className="item-icon" viewBox="0 0 64 64" aria-hidden="true">
			{Object.hasOwn(ITEM_ART, itemId) ? ITEM_ART[itemId] : NO_ART}
		</svg>
	);
}
