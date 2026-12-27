import type { Num } from '@cscremental/sim';

/** Writes a non-negative amount as text. It must work for any exponent, far beyond 1e308. */
export type Notation = (value: Num) => string;

const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const smallNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** Placeholder until the final notation is designed: plain digits below a million, then 1.23e45. */
export const scientificNotation: Notation = (value) => {
	if (value.lt(1000)) return smallNumber.format(value.toNumber());
	if (value.lt(999_999.5)) return wholeNumber.format(value.toNumber());

	// Rounding can carry over, and 9.999e45 should read 1.00e46 instead of 10.00e45.
	const rounded = value.mantissa.toFixed(2);
	return rounded === '10.00' ? `1.00e${value.exponent + 1}` : `${rounded}e${value.exponent}`;
};
