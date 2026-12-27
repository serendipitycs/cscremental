import { num, type Num } from '@cscremental/sim';

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const YEAR = 365 * DAY;

/**
 * Writes the time left as 40s, 5m 09s, 2h 05m or 3d 04h. It rounds up, so it never reads 0s while
 * there is still something to wait for.
 */
export function formatWait(seconds: Num | number): string {
	const exact = num(seconds);
	if (exact.lte(0)) return '0s';
	if (exact.gt(YEAR)) return 'over a year';

	// A wait below 1e-308 seconds becomes 0 as an ordinary number.
	const total = Math.max(1, Math.ceil(exact.toNumber()));
	if (total < MINUTE) return `${total}s`;
	if (total < HOUR) return pair(total, MINUTE, 'm', 's');
	const minutes = Math.ceil(total / MINUTE);
	if (minutes * MINUTE < DAY) return pair(minutes, HOUR / MINUTE, 'h', 'm');
	return pair(Math.ceil(total / HOUR), DAY / HOUR, 'd', 'h');
}

/**
 * Writes how long until a price is affordable, such as "ready in 40s", or "ready" when it already
 * is. Returns null when there is no income, because the wait would never end.
 */
export function formatReadyIn(amounts: { price: Num; money: Num; perSecond: Num }): string | null {
	const { price, money, perSecond } = amounts;
	if (money.gte(price)) return 'ready';
	if (perSecond.lte(0)) return null;
	// Subtracting two nearly equal amounts can give 0, but the price still isn't affordable.
	const seconds = price.minus(money).div(perSecond).max(1);
	return `ready in ${formatWait(seconds)}`;
}

function pair(count: number, size: number, large: string, small: string): string {
	return `${Math.floor(count / size)}${large} ${String(count % size).padStart(2, '0')}${small}`;
}
