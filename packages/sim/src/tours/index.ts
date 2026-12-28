import type { Content } from '@cscremental/content';
import type { GameEvent } from '../events.ts';
import { teamIncome } from '../income.ts';
import { openSlots, wornItemIds } from '../items/index.ts';
import type { Num } from '../num.ts';
import { focusBonus } from '../range/index.ts';
import type { FeatureRules, Refusal, Rules } from '../rules.ts';
import { addCopy, SEATS, type GameState, type OwnedCopy } from '../state.ts';
import { awayLevelsOf } from '../team/index.ts';
import { TICKS_PER_SECOND } from '../time.ts';
import { enterDay, openTours, swapContract, type Equipment } from './days.ts';
import { countsIncome, recordFact, type ContractFact, type TourReward } from './progress.ts';
import type { TourState } from './state.ts';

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
	| { readonly type: 'chooseTourItem'; readonly itemId: string };

export type TourEvent =
	| { readonly type: 'contractFinished'; readonly contractId: string }
	/** Cases and Renown go to the player right after this. */
	| { readonly type: 'tourReward'; readonly reward: TourReward }
	| { readonly type: 'tourItemChosen'; readonly copy: OwnedCopy };

/**
 * Daily contracts and the seasons they feed. They open at the first ascension, but stay closed while
 * content has no season. So contracts alone never pay anything that no screen explains.
 *
 * Missing: the Tour cup, and choosing which cosmetics to show.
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
	},

	/** Counts the income that this tick paid. */
	onTick: (state, rules) => {
		if (!wantsIncome(state, rules.content)) return state;
		const seconds = (1 + focusBonus(state, rules.content)) / TICKS_PER_SECOND;
		return count(state, { kind: 'incomeEarned', seconds }, rules);
	},

	onEvent: (state, event, rules) => {
		const { content } = rules;
		const { tours } = state.permanent;
		if (event.type === 'ascended' && !tours) return open(state, content);
		if (event.type === 'daySeen') {
			if (!tours) return open(state, content);
			const { previousDay, day } = event;
			const days = { latestDay: previousDay ?? day, today: day };
			return withTours(
				state,
				enterDay(tours, content, { ...days, ...equipmentOf(state, content) }),
			);
		}
		if (!tours) return state;
		return factsOf(state, event, content).reduce((next, fact) => count(next, fact, rules), state);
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

/** Closed-game income and training have no fact, because they would finish a contract without playing. */
function factsOf(state: GameState, event: GameEvent, content: Content): ContractFact[] {
	if (event.type === 'cupWon') return [{ kind: 'cupWon', itemIds: wornItemIds(state, content) }];
	if (event.type === 'recruitTrained') {
		return [{ kind: 'recruitTrained', level: event.level - awayLevelsOf(state, event.seat) }];
	}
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
	return { inventory: state.permanent.inventory, openSlots: openSlots(state, content) };
}

const withTours = (state: GameState, tours: TourState): GameState => ({
	...state,
	permanent: { ...state.permanent, tours },
});
