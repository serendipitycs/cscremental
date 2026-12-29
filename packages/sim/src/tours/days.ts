import type { Content, Contract, Season } from '@cscremental/content';
import { dayNumber, laterDay } from '../away/calendar.ts';
import { rollWeighted, seedRng, type RngState } from '../rng.ts';
import type { Refusal } from '../rules.ts';
import type { OwnedCopy, SlotId } from '../state.ts';
import { TOURS } from './numbers.ts';
import { isNewWeek, seasonOn } from './schedule.ts';
import { NEW_OFF_SEASON, type TourState } from './state.ts';

/** What the player has and has reached, which decides which contracts come up. */
export interface Equipment {
	readonly inventory: readonly OwnedCopy[];
	readonly openSlots: readonly SlotId[];
	/** Omit it to deal contracts whatever circuit they are for. */
	readonly bestCircuit?: number;
}

/** What decides which contracts are possible. */
interface Situation extends Equipment {
	readonly content: Content;
	readonly season: Season | null;
}

/** Starts Tours with the contracts of the first day. Takes the saved generator only as a seed. */
export function openTours(
	content: Content,
	{ rng, day, ...equipment }: Equipment & { readonly rng: RngState; readonly day: string },
): TourState {
	const situation = { content, season: seasonOn(content, day), ...equipment };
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
		cupSeason = null,
		...equipment
	}: Equipment & {
		readonly latestDay: string;
		readonly today: string;
		/** Of a running Tour cup. Contracts that it could still finish stay, even after that season. */
		readonly cupSeason?: Season | null;
	},
): TourState {
	const day = laterDay(latestDay, today);
	const newDays = Math.max(0, dayNumber(day) - dayNumber(latestDay));
	const season = seasonOn(content, day);
	const situation = { content, season, ...equipment };
	const seasonChanged = seasonOn(content, latestDay)?.id !== season?.id;

	let next = replaceImpossible(tours, situation, cupSeason);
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
		...equipment
	}: Equipment & { readonly contractId: string; readonly day: string },
): TourState | Refusal {
	if (!tours.contracts.some((waiting) => waiting.contractId === contractId)) return 'unknown-id';
	if (tours.swapUsed) return 'unavailable';
	const pool = steadyPool(tours, { content, season: seasonOn(content, day), ...equipment });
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
function replaceImpossible(
	tours: TourState,
	situation: Situation,
	cupSeason: Season | null,
): TourState {
	const { content } = situation;
	const stillPossible = tours.contracts.filter(({ contractId }) => {
		const contract = content.contracts.get(contractId);
		if (!contract) return false;
		if (isPossible(contract, situation)) return true;
		return cupSeason !== null && isPossible(contract, { ...situation, season: cupSeason });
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
		(contract) => contract.cadence === 'weekly' && canBeDealt(contract, situation),
	);
	if (pool.length === 0) return tours;
	const { value, rng } = pick(tours.rng, pool);
	const weekly = { contractId: value.id, progress: 0 };
	return { ...tours, rng, offSeason: { ...tours.offSeason, weekly } };
}

/** Daily contracts that can be dealt and aren't waiting yet. */
function dailyPool({ contracts }: TourState, situation: Situation): Contract[] {
	const waiting = new Set(contracts.map(({ contractId }) => contractId));
	return [...situation.content.contracts.values()].filter(
		(contract) =>
			contract.cadence === 'daily' && !waiting.has(contract.id) && canBeDealt(contract, situation),
	);
}

/** Those of them that don't need aiming. */
function steadyPool(tours: TourState, situation: Situation): Contract[] {
	return dailyPool(tours, situation).filter(({ type }) => type !== 'range');
}

/** Stricter than `isPossible`, so that a waiting contract stays when the player outgrows it. */
function canBeDealt(contract: Contract, situation: Situation): boolean {
	const { bestCircuit = 0 } = situation;
	const { untilBestCircuit = Infinity } = contract;
	return bestCircuit < untilBestCircuit && isPossible(contract, situation);
}

function isPossible({ seasonId, goal }: Contract, situation: Situation): boolean {
	const { content, season, inventory, openSlots } = situation;
	if (seasonId !== undefined && seasonId !== season?.id) return false;
	if (goal.kind === 'tourCups') return season !== null;
	if (goal.kind === 'cupsWearing' && goal.wearing === 'tourItem') {
		return (
			season !== null &&
			inventory.some(({ itemId }) => {
				const item = content.items.get(itemId);
				return item?.seasonId === season.id && openSlots.includes(item.slot);
			})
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
