/**
 * Daily contracts and the seasons they feed. These are plain functions on a `TourState`.
 *
 * Missing: commands, events and rules for the engine, which need that state in the save first. Then
 * also handing out rewards, choosing items, the Tour cup and selling Tour cases.
 */
export { enterDay, openTours, swapContract } from './days.ts';
export { TOURS } from './numbers.ts';
export {
	openWeekly,
	recordFact,
	tiersReached,
	type ContractFact,
	type FactResult,
	type TourReward,
} from './progress.ts';
export { nextSeason, seasonDaysLeft, seasonOn } from './schedule.ts';
export {
	seasonProgress,
	type ItemChoice,
	type OffSeasonProgress,
	type SeasonProgress,
	type TourState,
	type WaitingContract,
} from './state.ts';
