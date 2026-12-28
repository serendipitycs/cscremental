import type { Content, Season } from '@cscremental/content';
import { dayNumber } from '../away/calendar.ts';

const DAYS_PER_WEEK = 7;

/**
 * The season that runs on a calendar day, or null between seasons. It starts and ends at midnight
 * where the player is, so nobody needs to know their time zone.
 */
export function seasonOn(content: Content, day: string): Season | null {
	for (const season of content.seasons.values()) {
		if (dayOfSeason(season, day) >= 0 && seasonDaysLeft(season, day) > 0) return season;
	}
	return null;
}

/** The next season whose date is known, or null. */
export function nextSeason(content: Content, day: string): Season | null {
	return [...content.seasons.values()].find((season) => dayOfSeason(season, day) < 0) ?? null;
}

/** Counts the day itself, so it is 1 on the last day. */
export function seasonDaysLeft(season: Season, day: string): number {
	return season.weeklies.length * DAYS_PER_WEEK - dayOfSeason(season, day);
}

/** The weekly contracts that have opened by a day. They stay open until the season ends. */
export function openedWeeklies(season: Season, day: string): readonly string[] {
	return season.weeklies.slice(0, Math.floor(dayOfSeason(season, day) / DAYS_PER_WEEK) + 1);
}

/** True when a Monday came after `previousDay`. Weeks of a season count from its first day instead. */
export function isNewWeek(previousDay: string, day: string): boolean {
	// `dayNumber` is one less than a multiple of 7 on Mondays.
	const week = (date: string) => Math.floor((dayNumber(date) + 1) / DAYS_PER_WEEK);
	return week(day) > week(previousDay);
}

/** 0 on the first day, and negative before it. */
function dayOfSeason(season: Season, day: string): number {
	return dayNumber(day) - dayNumber(season.startsOn);
}
