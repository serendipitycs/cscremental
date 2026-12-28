import { formatMultiplier, formatNum, formatWhole, notations } from '@cscremental/format';
import type { Num } from '@cscremental/sim';
import { useSettings } from './settings.ts';

/** Formats amounts in the notation the player chose. Screens use this instead of `formatNum`. */
export function useFormat() {
	const notation = notations[useSettings().notation];
	return {
		amount: (value: Num) => formatNum(value, notation),
		/** For things that only come whole, such as Renown. */
		whole: (value: Num) => formatWhole(value, notation),
		multiplier: (value: Num) => formatMultiplier(value, notation),
	};
}
