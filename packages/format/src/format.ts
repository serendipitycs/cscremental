import type { Num } from '@cscremental/sim';
import { notations, type Notation } from './notation.ts';

/** Used unless the caller passes the notation the player chose. */
const ACTIVE_NOTATION: Notation = notations.standard;

/** The only way amounts become text for people. Saves use serializeNum, which is exact. */
export function formatNum(value: Num, notation: Notation = ACTIVE_NOTATION): string {
	const text = notation(value.abs());
	return value.lt(0) && text !== '0.00' ? `-${text}` : text;
}

/** For fixed gains such as ×7 or ×1.5. They don't count up, so trailing zeros are dropped. */
export function formatMultiplier(value: Num, notation: Notation = ACTIVE_NOTATION): string {
	const text = formatNum(value, notation).replace(/\.(\d*?)0+(?!\d)/, (_, kept: string) =>
		kept === '' ? '' : `.${kept}`,
	);
	return `×${text}`;
}
