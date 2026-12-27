import Decimal from 'break_infinity.js';

/**
 * Every amount that can grow without limit is a Num (up to about 1e9e15). Treat it as immutable.
 * Only this file imports the library, so it can be swapped in one place.
 */
export type Num = Decimal;

export function num(value: Num | number | string): Num {
	return new Decimal(value);
}

/** Writes mantissa and exponent directly, because Decimal.toString() can lose the last digits. */
export function serializeNum(value: Num): string {
	return `${value.mantissa}e${value.exponent}`;
}

/** Returns null when the text is not a finite number. */
export function parseNum(text: string): Num | null {
	if (!/^-?\d+(\.\d+)?(e[+-]?\d+)?$/.test(text)) return null;
	const value = new Decimal(text);
	return Number.isFinite(value.mantissa) && Number.isFinite(value.exponent) ? value : null;
}
