/** Counts calendar days, so the difference between two results is the number of days between them. */
export function dayNumber(day: string): number {
	const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
	// Counting years from March puts the leap day last, where it shifts no other month.
	const marchYear = month > 2 ? year : year - 1;
	const monthsSinceMarch = (month + 9) % 12;
	const leapDays =
		Math.floor(marchYear / 4) - Math.floor(marchYear / 100) + Math.floor(marchYear / 400);
	return marchYear * 365 + leapDays + Math.floor((monthsSinceMarch * 306 + 5) / 10) + date;
}

/**
 * The latest day seen, once the device says it is `today`. A clock set back by a day keeps the later
 * one, so that day can't be played twice. Set back further, it starts again from today, because
 * otherwise a clock that was once wrong would lock the player out until that date.
 */
export function laterDay(latestDay: string | null, today: string): string {
	if (latestDay === null) return today;
	return dayNumber(latestDay) - dayNumber(today) === 1 ? latestDay : today;
}
