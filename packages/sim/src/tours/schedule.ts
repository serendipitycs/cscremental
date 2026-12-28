import type { Content, Season } from '@cscremental/content';
import { dayNumber } from '../away/calendar.ts';
import type { GameState } from '../state.ts';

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

/** The season that the player is in, or null between seasons and until Tours open. */
export function currentSeason({ permanent }: GameState, content: Content): Season | null {
	const { tours, latestDay } = permanent;
	return tours && latestDay !== null ? seasonOn(content, latestDay) : null;
}

/** False before the season starts, and for one that content doesn't have. */
export function hasSeasonEnded({ seasons }: Content, seasonId: string, day: string): boolean {
	const season = seasons.get(seasonId);
	return season !== undefined && seasonDaysLeft(season, day) <= 0;
}

/** True for the case of any season, past ones too. */
export function isTourCase({ seasons }: Content, caseId: string): boolean {
	return [...seasons.values()].some((season) => season.caseId === caseId);
}

/** The next season whose date is known, or null. */
export function nextSeason(content: Content, day: string): Season | null {
	return [...content.seasons.values()].find((season) => dayOfSeason(season, day) < 0) ?? null;
}

/** Counts the day itself, so it is 1 on the last day. */
export function seasonDaysLeft(season: Season, day: string): number {
	return season.weeklies.length * DAYS_PER_WEEK - dayOfSeason(season, day);
}

/** The weekly contracts that have opened by a day. A Tour cup can still finish one after the season. */
export function openedWeeklies(season: Season, day: string): readonly string[] {
	const count = Math.floor(dayOfSeason(season, day) / DAYS_PER_WEEK) + 1;
	return season.weeklies.slice(0, Math.max(0, count));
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
