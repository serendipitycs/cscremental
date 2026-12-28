import {
	RARITIES,
	type Content,
	type Item,
	type Season,
	type SeasonReward,
} from '@cscremental/content';
import {
	hasSeasonEnded,
	openedWeeklies,
	seasonDaysLeft,
	tiersReached,
	TOURS,
	type OwnedCopy,
	type Stars,
	type TourState,
} from '@cscremental/sim';

const DAYS_PER_WEEK = 7;
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

export interface NextTier {
	/** Null once the track is finished. Then the next reward is another case. */
	readonly tier: { readonly number: number; readonly reward: SeasonReward } | null;
	/** Marks since the last reward. */
	readonly marks: number;
	readonly marksNeeded: number;
}

export function nextTier(season: Season, marks: number): NextTier {
	const reached = tiersReached(season, marks);
	const reward = season.track[reached];
	const beyond = marks - reached * TOURS.marksPerTier;
	return reward
		? { tier: { number: reached + 1, reward }, marks: beyond, marksNeeded: TOURS.marksPerTier }
		: { tier: null, marks: beyond % TOURS.marksPerCase, marksNeeded: TOURS.marksPerCase };
}

/** The latest season that is over and that the player took part in, or null. */
export function lastSeason(tours: TourState, content: Content, day: string): Season | null {
	return (
		[...content.seasons.values()].findLast(
			({ id }) => Object.hasOwn(tours.seasons, id) && hasSeasonEnded(content, id, day),
		) ?? null
	);
}

/** Days until the next weekly contract opens, or null when all of them have. */
export function daysUntilNextWeekly(season: Season, day: string): number | null {
	if (openedWeeklies(season, day).length === season.weeklies.length) return null;
	return seasonDaysLeft(season, day) % DAYS_PER_WEEK || DAYS_PER_WEEK;
}

export function daysUntilStart({ startsOn }: Season, day: string): number {
	// Dates without a time are read as UTC, where every day has 24 hours.
	return (Date.parse(startsOn) - Date.parse(day)) / DAY_MILLISECONDS;
}

export function lastDay(season: Season, day: string): string {
	const daysAfter = seasonDaysLeft(season, day) - 1;
	return new Date(Date.parse(day) + daysAfter * DAY_MILLISECONDS).toISOString().slice(0, 10);
}

const DATE = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });

/** Such as "February 21". */
export const dateText = (day: string): string => DATE.format(Date.parse(day));

export const daysText = (days: number): string => (days === 1 ? '1 day' : `${days} days`);

export interface CollectedItem {
	readonly item: Item;
	readonly count: number;
	/** Of the best copy. */
	readonly stars: Stars;
}

/** The items of a season that the player owns, from most common to rarest. */
export function collectedItems(
	inventory: readonly OwnedCopy[],
	content: Content,
	seasonId: string,
): CollectedItem[] {
	const collected = new Map<string, CollectedItem>();
	for (const { itemId, stars } of inventory) {
		const item = content.items.get(itemId);
		if (item?.seasonId !== seasonId) continue;
		const { count, stars: best } = collected.get(itemId) ?? { count: 0, stars };
		collected.set(itemId, { item, count: count + 1, stars: stars > best ? stars : best });
	}
	const rank = ({ item }: CollectedItem) => RARITIES.indexOf(item.rarity);
	return [...collected.values()].sort((a, b) => rank(a) - rank(b));
}
