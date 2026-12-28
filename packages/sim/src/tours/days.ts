import type { Content, Contract, Season } from '@cscremental/content';
import { dayNumber, laterDay } from '../away/calendar.ts';
import { rollWeighted, seedRng, type RngState } from '../rng.ts';
import type { Refusal } from '../rules.ts';
import type { OwnedCopy } from '../state.ts';
import { TOURS } from './numbers.ts';
import { isNewWeek, seasonOn } from './schedule.ts';
import { NEW_OFF_SEASON, type TourState } from './state.ts';

/** What decides which contracts are possible. */
interface Situation {
	readonly content: Content;
	readonly season: Season | null;
	readonly inventory: readonly OwnedCopy[];
}

/** Starts Tours with the contracts of the first day. Takes the saved generator only as a seed. */
export function openTours(
	content: Content,
	{ rng, day, inventory }: { rng: RngState; day: string; inventory: readonly OwnedCopy[] },
): TourState {
	const situation = { content, season: seasonOn(content, day), inventory };
	const empty: TourState = {
		rng: seedRng(`tours ${rng.join(' ')}`),
		contracts: [],
		swapUsed: false,
		seasons: {},
		offSeason: NEW_OFF_SEASON,
		itemChoices: [],
		looks: {},
	};
	return dealDay(dealOffSeasonWeekly(empty, situation), situation);
}

/**
 * Call it whenever the game opens, the device wakes up or the date changes. `latestDay` is the latest
 * day seen before, and `today` is the date on the device.
 *
 * Only days after the latest one bring something new. A clock set back brings nothing, and once
 * `laterDay` has accepted the earlier date, the next day after it counts again.
 */
export function enterDay(
	tours: TourState,
	content: Content,
	{
		latestDay,
		today,
		inventory,
	}: { latestDay: string; today: string; inventory: readonly OwnedCopy[] },
): TourState {
	const day = laterDay(latestDay, today);
	const newDays = Math.max(0, dayNumber(day) - dayNumber(latestDay));
	const season = seasonOn(content, day);
	const situation = { content, season, inventory };
	const seasonChanged = seasonOn(content, latestDay)?.id !== season?.id;

	let next = seasonChanged ? { ...tours, offSeason: NEW_OFF_SEASON } : tours;
	next = replaceImpossible(next, situation);
	if (newDays === 0) return next;

	next = { ...next, swapUsed: false };
	if (seasonChanged || isNewWeek(latestDay, day)) next = dealOffSeasonWeekly(next, situation);
	// More days than it takes to fill every place would change nothing.
	const daysToDeal = Math.min(newDays, Math.ceil(TOURS.maxWaiting / TOURS.contractsPerDay));
	for (let dealt = 0; dealt < daysToDeal; dealt++) next = dealDay(next, situation);
	return next;
}

/**
 * Puts another contract in the place of a waiting one, once a day. The new one never needs aiming, so
 * a player who doesn't aim can finish every day.
 */
export function swapContract(
	tours: TourState,
	content: Content,
	{
		contractId,
		day,
		inventory,
	}: { contractId: string; day: string; inventory: readonly OwnedCopy[] },
): TourState | Refusal {
	if (!tours.contracts.some((waiting) => waiting.contractId === contractId)) return 'unknown-id';
	if (tours.swapUsed) return 'unavailable';
	const pool = steadyPool(tours, { content, season: seasonOn(content, day), inventory });
	if (pool.length === 0) return 'unavailable';
	const { value, rng } = pick(tours.rng, pool);
	return {
		...tours,
		rng,
		swapUsed: true,
		contracts: tours.contracts.map((waiting) =>
			waiting.contractId === contractId ? { contractId: value.id, progress: 0 } : waiting,
		),
	};
}

/** One day's contracts, as far as there is room. */
function dealDay(tours: TourState, situation: Situation): TourState {
	let next = tours;
	let aiming = 0;
	for (let dealt = 0; dealt < TOURS.contractsPerDay; dealt++) {
		const pool =
			aiming < TOURS.aimingPerDay ? dailyPool(next, situation) : steadyPool(next, situation);
		if (next.contracts.length >= TOURS.maxWaiting || pool.length === 0) return next;
		const { value, rng } = pick(next.rng, pool);
		if (value.type === 'range') aiming++;
		next = { ...next, rng, contracts: [...next.contracts, { contractId: value.id, progress: 0 }] };
	}
	return next;
}

/** A contract that can't be finished any more, such as one of a season that ended, makes way. */
function replaceImpossible(tours: TourState, situation: Situation): TourState {
	const { content } = situation;
	const stillPossible = tours.contracts.filter(({ contractId }) => {
		const contract = content.contracts.get(contractId);
		return contract && isPossible(contract, situation);
	});
	let next: TourState = { ...tours, contracts: stillPossible };
	for (let missing = tours.contracts.length - stillPossible.length; missing > 0; missing--) {
		const pool = steadyPool(next, situation);
		if (pool.length === 0) break;
		const { value, rng } = pick(next.rng, pool);
		next = { ...next, rng, contracts: [...next.contracts, { contractId: value.id, progress: 0 }] };
	}
	return next;
}

/** A season has its own list of weekly contracts. An unfinished one stays, and none pile up. */
function dealOffSeasonWeekly(tours: TourState, situation: Situation): TourState {
	const { weekly: waiting } = tours.offSeason;
	const isWaiting = waiting && situation.content.contracts.has(waiting.contractId);
	if (situation.season || isWaiting) return tours;
	const pool = [...situation.content.contracts.values()].filter(
		(contract) => contract.cadence === 'weekly' && isPossible(contract, situation),
	);
	if (pool.length === 0) return tours;
	const { value, rng } = pick(tours.rng, pool);
	const weekly = { contractId: value.id, progress: 0 };
	return { ...tours, rng, offSeason: { ...tours.offSeason, weekly } };
}

/** Daily contracts that are possible and not waiting yet. */
function dailyPool({ contracts }: TourState, situation: Situation): Contract[] {
	const waiting = new Set(contracts.map(({ contractId }) => contractId));
	return [...situation.content.contracts.values()].filter(
		(contract) =>
			contract.cadence === 'daily' && !waiting.has(contract.id) && isPossible(contract, situation),
	);
}

/** Those of them that don't need aiming. */
function steadyPool(tours: TourState, situation: Situation): Contract[] {
	return dailyPool(tours, situation).filter(({ type }) => type !== 'range');
}

function isPossible({ seasonId, goal }: Contract, situation: Situation): boolean {
	const { content, season, inventory } = situation;
	if (seasonId !== undefined && seasonId !== season?.id) return false;
	if (goal.kind === 'tourCups') return season !== null;
	if (goal.kind === 'cupsWearing' && goal.wearing === 'tourItem') {
		return (
			season !== null &&
			inventory.some(({ itemId }) => content.items.get(itemId)?.seasonId === season.id)
		);
	}
	return true;
}

function pick(rng: RngState, pool: readonly Contract[]) {
	const roll = rollWeighted(
		rng,
		pool.map((contract) => ({ contract, weight: 1 })),
	);
	return { value: roll.value.contract, rng: roll.rng };
}
