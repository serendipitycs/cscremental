const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * Up to when time counts as paid, once it was paid up to `now`. A clock set back by up to a day keeps
 * the later moment, so moving it forward again pays nothing twice. Set back further, it starts again
 * from now, because otherwise a clock that was once years ahead would stop all closed-game income.
 */
export function payUntil(paidUntil: number, now: number): number {
	const setBack = paidUntil - now;
	return setBack > 0 && setBack <= DAY_MILLISECONDS ? paidUntil : now;
}

/** The calendar day where the player is, such as "2026-12-27". */
export function calendarDay(now: number): string {
	const date = new Date(now);
	const pad = (value: number, length: number) => String(value).padStart(length, '0');
	return [pad(date.getFullYear(), 4), pad(date.getMonth() + 1, 2), pad(date.getDate(), 2)].join(
		'-',
	);
}

/** The first moment of the calendar day where the player is. */
export function startOfDay(now: number): number {
	return new Date(now).setHours(0, 0, 0, 0);
}
