import type { Content, Contract, Rarity, Season, SeasonReward } from '@cscremental/content';
import { TOURS } from './numbers.ts';
import { openedWeeklies, seasonOn } from './schedule.ts';
import { seasonProgress, type TourState, type WaitingContract } from './state.ts';

/** Something the player or the team did that contracts can count. */
export type ContractFact =
	| { readonly kind: 'headshot' }
	/** Hits in a row right now. */
	| { readonly kind: 'streak'; readonly hits: number }
	/** `itemIds` is everything the team had equipped. */
	| { readonly kind: 'cupWon'; readonly itemIds: readonly string[] }
	/** Counts as a cup too, always for its own season, even when that ended while the cup ran. */
	| {
			readonly kind: 'tourCupWon';
			readonly seasonId: string;
			readonly itemIds: readonly string[];
	  }
	| { readonly kind: 'recruitTrained'; readonly level: number }
	/** Money earned, divided by the team's income per second at that moment. */
	| { readonly kind: 'incomeEarned'; readonly seconds: number };

/** What Marks paid. The rules that own cases, Renown and items hand it out. */
export type TourReward =
	/** Null stands for the newest normal case. */
	| { readonly kind: 'cases'; readonly caseId: string | null; readonly count: number }
	| { readonly kind: 'cosmetic'; readonly cosmeticId: string }
	/** A matching set with one cosmetic of each kind. */
	| { readonly kind: 'signatureLook'; readonly cosmeticIds: readonly string[] }
	| { readonly kind: 'renown'; readonly bestRuns: number }
	/** Already waits in `itemChoices`. */
	| { readonly kind: 'itemChoice'; readonly seasonId: string; readonly rarity: Rarity };

export interface FactResult {
	readonly tours: TourState;
	/** Ids of the contracts that this finished. */
	readonly finished: readonly string[];
	readonly rewards: readonly TourReward[];
}

/**
 * Counts a fact towards every waiting contract and the weekly one, and adds the Marks of those that
 * it finishes. `day` is the latest day seen, which decides whether a season gets the Marks, except for
 * a Tour cup. Returns the same state when nothing changed, because most facts don't matter.
 */
export function recordFact(
	tours: TourState,
	content: Content,
	day: string,
	fact: ContractFact,
): FactResult {
	const season =
		fact.kind === 'tourCupWon'
			? (content.seasons.get(fact.seasonId) ?? null)
			: seasonOn(content, day);
	const finished: string[] = [];
	const advance = (waiting: WaitingContract): WaitingContract | null => {
		const contract = content.contracts.get(waiting.contractId);
		// Seasons can follow each other without a gap, and a Tour cup of the old one may still run.
		const isOfOtherSeason = contract?.seasonId !== undefined && contract.seasonId !== season?.id;
		if (!contract || isOfOtherSeason) return waiting;
		const progress = progressAfter(contract.goal, waiting.progress, fact, content, season);
		if (progress >= contract.goal.target) {
			finished.push(contract.id);
			return null;
		}
		return progress === waiting.progress ? waiting : { ...waiting, progress };
	};

	const contracts = tours.contracts.flatMap((waiting) => advance(waiting) ?? []);
	const dailyMarks = finished.length * TOURS.marksPerContract;
	let next = isSameList(contracts, tours.contracts) ? tours : { ...tours, contracts };

	const weekly = openWeekly(tours, content, day, season);
	const weeklyAfter = weekly && advance(weekly);
	if (weekly !== weeklyAfter) next = withWeekly(next, season, weekly!.contractId, weeklyAfter);
	const marks = dailyMarks + (weekly && !weeklyAfter ? TOURS.marksPerWeekly : 0);
	return { ...addMarks(next, season, marks), finished };
}

/**
 * The weekly contract to play now, or null. In a season they come one after the other, so a player
 * who missed some weeks can still finish them all.
 */
export function openWeekly(
	tours: TourState,
	content: Content,
	day: string,
	season = seasonOn(content, day),
): WaitingContract | null {
	if (!season) return tours.offSeason.weekly;
	const { finishedWeeklies, weeklyProgress } = seasonProgress(tours, season.id);
	const contractId = openedWeeklies(season, day).find((id) => !finishedWeeklies.includes(id));
	return contractId === undefined ? null : { contractId, progress: weeklyProgress };
}

/** Whether any contract to play now counts money, because working that out takes time on every tick. */
export function countsIncome(tours: TourState, content: Content, day: string): boolean {
	return [...tours.contracts, openWeekly(tours, content, day)].some(
		(waiting) => waiting && content.contracts.get(waiting.contractId)?.goal.kind === 'income',
	);
}

/** Finished tiers of the season's track. */
export function tiersReached(season: Season, marks: number): number {
	return Math.min(season.track.length, Math.floor(marks / TOURS.marksPerTier));
}

function withWeekly(
	tours: TourState,
	season: Season | null,
	contractId: string,
	/** Null once it is finished. */
	weekly: WaitingContract | null,
): TourState {
	if (!season) return { ...tours, offSeason: { ...tours.offSeason, weekly } };
	const progress = seasonProgress(tours, season.id);
	const change = weekly
		? { weeklyProgress: weekly.progress }
		: { weeklyProgress: 0, finishedWeeklies: [...progress.finishedWeeklies, contractId] };
	return { ...tours, seasons: { ...tours.seasons, [season.id]: { ...progress, ...change } } };
}

function addMarks(
	tours: TourState,
	season: Season | null,
	added: number,
): Pick<FactResult, 'tours' | 'rewards'> {
	if (added === 0) return { tours, rewards: [] };
	if (!season) {
		const total = tours.offSeason.marks + added;
		const count = Math.floor(total / TOURS.marksPerCase);
		return {
			tours: { ...tours, offSeason: { ...tours.offSeason, marks: total % TOURS.marksPerCase } },
			rewards: count > 0 ? [{ kind: 'cases', caseId: null, count }] : [],
		};
	}

	const progress = seasonProgress(tours, season.id);
	const marks = progress.marks + added;
	const rewards = season.track
		.slice(tiersReached(season, progress.marks), tiersReached(season, marks))
		.map((reward) => toReward(reward, season));
	const count = extraCases(season, marks) - extraCases(season, progress.marks);
	if (count > 0) rewards.push({ kind: 'cases', caseId: season.caseId, count });
	const choices = rewards.flatMap((reward) =>
		reward.kind === 'itemChoice' ? [{ seasonId: reward.seasonId, rarity: reward.rarity }] : [],
	);
	return {
		tours: {
			...tours,
			seasons: { ...tours.seasons, [season.id]: { ...progress, marks } },
			itemChoices: [...tours.itemChoices, ...choices],
		},
		rewards,
	};
}

/** Cases earned so far with Marks beyond the end of the track. */
function extraCases(season: Season, marks: number): number {
	const beyond = marks - season.track.length * TOURS.marksPerTier;
	return Math.max(0, Math.floor(beyond / TOURS.marksPerCase));
}

function toReward(reward: SeasonReward, season: Season): TourReward {
	if (reward.kind === 'cases') return { ...reward, caseId: season.caseId };
	if (reward.kind === 'itemChoice') return { ...reward, seasonId: season.id };
	return reward;
}

function progressAfter(
	goal: Contract['goal'],
	progress: number,
	fact: ContractFact,
	content: Content,
	season: Season | null,
): number {
	switch (goal.kind) {
		case 'headshots':
			return fact.kind === 'headshot' ? progress + 1 : progress;
		case 'streak':
			return fact.kind === 'streak' ? Math.max(progress, fact.hits) : progress;
		case 'cups':
			return isCup(fact) ? progress + 1 : progress;
		case 'tourCups':
			return fact.kind === 'tourCupWon' ? progress + 1 : progress;
		case 'trainingLevel':
			return fact.kind === 'recruitTrained' ? Math.max(progress, fact.level) : progress;
		case 'income':
			return fact.kind === 'incomeEarned' ? progress + fact.seconds : progress;
		case 'cupsWearing': {
			if (!isCup(fact)) return progress;
			const items = fact.itemIds.map((itemId) => content.items.get(itemId));
			const counts =
				goal.wearing === 'tourItem'
					? season !== null && items.some((item) => item?.seasonId === season.id)
					: items.length > 0 && items.every((item) => item?.rarity === 'blue');
			return counts ? progress + 1 : progress;
		}
	}
}

const isCup = (fact: ContractFact) => fact.kind === 'cupWon' || fact.kind === 'tourCupWon';

function isSameList<T>(a: readonly T[], b: readonly T[]): boolean {
	return a.length === b.length && a.every((value, index) => value === b[index]);
}
