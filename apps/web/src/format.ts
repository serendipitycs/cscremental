import type { Num } from '@cscremental/sim';

const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const smallNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

export function formatNum(value: Num): string {
	if (value.gte(1e6)) return value.toExponential(2).replace('e+', 'e');
	return (value.lt(1000) ? smallNumber : wholeNumber).format(value.toNumber());
}
