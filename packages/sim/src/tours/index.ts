import type { Content, CosmeticKind } from '@cscremental/content';
import type { GameEvent } from '../events.ts';
import { teamIncome } from '../income.ts';
import { openSlots, wornItemIds } from '../items/index.ts';
import type { Num } from '../num.ts';
import { focusBonus } from '../range/index.ts';
import type { FeatureRules, Refusal, Rules } from '../rules.ts';
import { addCopy, SEATS, type GameState, type OwnedCopy } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { nextTourCup, playTourCup, tourCupBlocker } from './cup.ts';
import { enterDay, openTours, swapContract, type Equipment } from './days.ts';
import { chooseLook } from './looks.ts';
import { countsIncome, recordFact, type ContractFact, type TourReward } from './progress.ts';
import { currentSeason } from './schedule.ts';
import type { TourState } from './state.ts';

export {
	nextTourCup,
	runningTourCup,
	tourCupBlocker,
	type NextTourCup,
	type RunningTourCup,
} from './cup.ts';
export { lookInUse, ownedCosmetics } from './looks.ts';
export { TOURS } from './numbers.ts';
export { openWeekly, tiersReached, type TourReward } from './progress.ts';
export {
	currentSeason,
	hasSeasonEnded,
	isTourCase,
	nextSeason,
	openedWeeklies,
	seasonDaysLeft,
	seasonOn,
} from './schedule.ts';
export {
	seasonProgress,
	type ItemChoice,
	type OffSeasonProgress,
	type SeasonProgress,
	type TourState,
	type WaitingContract,
} from './state.ts';

export type TourCommand =
	/** Once a day. The new contract takes the same place and never needs aiming. */
	| { readonly type: 'swapContract'; readonly contractId: string }
	/** Uses up the one of `itemChoices` that fits the season and rarity of the item. */
	| { readonly type: 'chooseTourItem'; readonly itemId: string }
	/** Runs beside the normal cups and can't be lost. The Coach leaves it to the player. */
	| { readonly type: 'enterTourCup' }
	/** Only a cosmetic that the player owns. Null goes back to the normal look. */
	| {
			readonly type: 'chooseLook';
			readonly kind: CosmeticKind;
			readonly cosmeticId: string | null;
	  };

export type TourEvent =
	| { readonly type: 'contractFinished'; readonly contractId: string }
	/** Cases and Renown go to the player right after this. */
	| { readonly type: 'tourReward'; readonly reward: TourReward }
	| { readonly type: 'tourItemChosen'; readonly copy: OwnedCopy }
	| { readonly type: 'tourCupWon'; readonly seasonId: string };

/**
 * Daily contracts and the seasons they feed. They open at the first ascension, but stay closed while
 * content has no season. So contracts alone never pay anything that no screen explains.
 */
export const tourRules: FeatureRules<TourCommand> = {
	commands: {
		swapContract: (state, { contractId }, { content }) => {
			const { tours, latestDay } = state.permanent;
			if (!tours || latestDay === null) return 'locked';
			const swapped = swapContract(tours, content, {
				contractId,
				day: latestDay,
				...equipmentOf(state, content),
			});
			return typeof swapped === 'string' ? swapped : withTours(state, swapped);
		},

		chooseTourItem: (state, { itemId }, rules) => chooseItem(state, itemId, rules),

		chooseLook: (state, { kind, cosmeticId }, { content }) => {
			const { tours } = state.permanent;
			if (!tours) return 'locked';
			const chosen = chooseLook(tours, content, kind, cosmeticId);
			return typeof chosen === 'string' ? chosen : withTours(state, chosen);
		},

		enterTourCup: (state, _, { content }) => {
			const blocker = tourCupBlocker(state, content);
			if (blocker) return blocker;
			const { run } = state;
			const { seasonId, fee } = nextTourCup(state, content)!;
			const tourCup = { seasonId, elapsedTicks: 0 };
			return { ...state, run: { ...run, money: run.money.sub(fee), tourCup } };
		},
	},

	/** Plays the Tour cup, and counts the income that this tick paid. */
	onTick: (state, rules) => {
		const next = playTourCup(state, rules);
		if (!wantsIncome(next, rules.content)) return next;
		const seconds = (1 + focusBonus(next, rules.content)) / TICKS_PER_SECOND;
		return count(next, { kind: 'incomeEarned', seconds }, rules);
	},

	onEvent: (state, event, rules) => {
		const { content } = rules;
		const { tours } = state.permanent;
		if (event.type === 'ascended' && !tours) return open(state, content);
		if (event.type === 'daySeen') {
			if (!tours) return open(state, content);
			return visit(state, content, event.previousDay ?? event.day, event.day);
		}
		if (!tours) return state;
		const next = factsOf(state, event, content).reduce(
			(counted, fact) => count(counted, fact, rules),
			state,
		);
		return wasLastCup(next, event, content) ? visit(next, content) : next;
	},
};

/** Also for players who ascended before the game had Tours. */
function open(state: GameState, content: Content): GameState {
	const { ascensions, latestDay, rng } = state.permanent;
	if (ascensions === 0 || latestDay === null || content.seasons.size === 0) return state;
	return withTours(
		state,
		openTours(content, { rng, day: latestDay, ...equipmentOf(state, content) }),
	);
}

/** Without days, it only replaces contracts that became impossible. */
function visit(
	state: GameState,
	content: Content,
	latestDay = state.permanent.latestDay!,
	today = latestDay,
): GameState {
	const { tourCup } = state.run;
	const cupSeason = tourCup && content.seasons.get(tourCup.seasonId);
	const situation = { latestDay, today, cupSeason, ...equipmentOf(state, content) };
	return withTours(state, enterDay(state.permanent.tours!, content, situation));
}

/** True when a Tour cup ends after its season. Contracts that waited for it have to make way. */
function wasLastCup(state: GameState, event: GameEvent, content: Content): boolean {
	const seasonId =
		event.type === 'tourCupWon'
			? event.seasonId
			: event.type === 'ascended' && event.previousRun.tourCup?.seasonId;
	const season = seasonId ? content.seasons.get(seasonId) : undefined;
	if (state.permanent.latestDay === null) return false;
	return season !== undefined && season !== currentSeason(state, content);
}

/** Closed-game income has no fact, because it would finish a contract without playing. */
function factsOf(state: GameState, event: GameEvent, content: Content): ContractFact[] {
	if (event.type === 'cupWon') return [{ kind: 'cupWon', itemIds: wornItemIds(state, content) }];
	if (event.type === 'tourCupWon') {
		const { seasonId } = event;
		return [{ kind: 'tourCupWon', seasonId, itemIds: wornItemIds(state, content) }];
	}
	if (event.type === 'recruitTrained') return [{ kind: 'recruitTrained', level: event.level }];
	if (event.type !== 'targetHit') return [];

	const facts: ContractFact[] = [{ kind: 'streak', hits: event.streak }];
	if (event.zone === 'head') facts.push({ kind: 'headshot' });
	if (event.pay.gt(0) && wantsIncome(state, content)) {
		facts.push({ kind: 'incomeEarned', seconds: secondsOfIncome(state, content, event.pay) });
	}
	return facts;
}

/** Without a recruit there is no income to measure money in. */
function wantsIncome({ run, permanent }: GameState, content: Content): boolean {
	const { tours, latestDay } = permanent;
	if (!tours || latestDay === null) return false;
	return SEATS.some((seat) => run.recruits[seat]) && countsIncome(tours, content, latestDay);
}

function secondsOfIncome(state: GameState, content: Content, money: Num): number {
	// Both grow together, so this stays small. Even infinity would only finish the contract.
	return money.div(teamIncome(state, content)).toNumber();
}

function count(state: GameState, fact: ContractFact, { content, emit }: Rules): GameState {
	const { tours, latestDay } = state.permanent;
	if (!tours || latestDay === null) return state;
	const result = recordFact(tours, content, latestDay, fact);
	for (const contractId of result.finished) emit({ type: 'contractFinished', contractId });
	for (const reward of result.rewards) emit({ type: 'tourReward', reward });
	return result.tours === tours ? state : withTours(state, result.tours);
}

function chooseItem(
	state: GameState,
	itemId: string,
	{ content, emit }: Rules,
): GameState | Refusal {
	const { permanent } = state;
	const { tours } = permanent;
	if (!tours) return 'locked';
	const item = content.items.get(itemId);
	if (!item) return 'unknown-id';
	const used = tours.itemChoices.findIndex(
		({ seasonId, rarity }) => seasonId === item.seasonId && rarity === item.rarity,
	);
	if (used < 0) return 'unavailable';

	const { seasonId } = tours.itemChoices[used]!;
	// Rolls the wear with the generator of Tours, so that choosing never changes what cases drop.
	const added = addCopy({ ...permanent, rng: tours.rng }, itemId, { kind: 'tour', seasonId });
	emit({ type: 'tourItemChosen', copy: added.inventory.at(-1)! });
	const itemChoices = tours.itemChoices.toSpliced(used, 1);
	return {
		...state,
		permanent: { ...added, rng: permanent.rng, tours: { ...tours, rng: added.rng, itemChoices } },
	};
}

function equipmentOf(state: GameState, content: Content): Equipment {
	const { inventory, bestCircuit } = state.permanent;
	return { inventory, bestCircuit, openSlots: openSlots(state, content) };
}

const withTours = (state: GameState, tours: TourState): GameState => ({
	...state,
	permanent: { ...state.permanent, tours },
});
