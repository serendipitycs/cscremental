import type { Num } from '@cscremental/sim';
import { scientificNotation, type Notation } from './notation.ts';

/** Change this line to switch the notation everywhere. */
const ACTIVE_NOTATION: Notation = scientificNotation;

/** The only way amounts become text for people. Saves use serializeNum, which is exact. */
export function formatNum(value: Num, notation: Notation = ACTIVE_NOTATION): string {
	return value.lt(0) ? `-${notation(value.neg())}` : notation(value);
}
