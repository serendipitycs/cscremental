import type { Content, Contract, CosmeticKind, SeasonReward } from '@cscremental/content';
import { formatWait } from '@cscremental/format';
import { renownForBestRuns, TOURS, type GameState, type Num } from '@cscremental/sim';
import { wearText } from '../loadout/wear.ts';
import type { TourNewsEntry } from './tour-news.ts';

export interface ContractProgress {
	readonly label: string;
	/** From 0 to 1. */
	readonly value: number;
	readonly text: string;
}

export function contractProgress({ goal }: Contract, progress: number): ContractProgress {
	const { kind, target } = goal;
	const value = progress / target;
	// Money is counted in seconds. What is left rounds up, so it never reads 0s too early.
	if (kind === 'income') {
		return { label: 'Team income', value, text: `${formatWait(target - progress)} left` };
	}
	return { label: GOAL_LABELS[kind], value, text: `${progress} / ${target}` };
}

const GOAL_LABELS: Readonly<Record<Exclude<Contract['goal']['kind'], 'income'>, string>> = {
	headshots: 'Headshots',
	streak: 'Best streak',
	cups: 'Cups won',
	tourCups: 'Tour cups won',
	trainingLevel: 'Highest level trained',
	cupsWearing: 'Cups won',
};

export const COSMETIC_KIND_NAMES: Readonly<Record<CosmeticKind, string>> = {
	badgeFrame: 'Badge frame',
	rangeBackdrop: 'Range backdrop',
	targetLook: 'Target look',
	hitEffect: 'Hit effect',
};

/** A season may name its cup. The season is the one the cup was entered in, which may have ended. */
export const tourCupName = (content: Content, seasonId: string): string =>
	content.seasons.get(seasonId)?.cup?.name ?? 'Tour cup';

export const marksOf = ({ cadence }: Contract): number =>
	cadence === 'weekly' ? TOURS.marksPerWeekly : TOURS.marksPerContract;

export const marksText = (marks: number): string => (marks === 1 ? '1 Mark' : `${marks} Marks`);

export function caseText(content: Content, caseId: string, count: number): string {
	const name = content.cases.get(caseId)?.name ?? 'Case';
	return count === 1 ? name : `${name} ×${count}`;
}

/** What a tier of the track pays. Renown is what it would be now, as it grows with the best circuit. */
export function rewardText(
	reward: SeasonReward,
	caseId: string,
	state: GameState,
	content: Content,
	whole: (value: Num) => string,
): string {
	switch (reward.kind) {
		case 'cases':
			return caseText(content, caseId, reward.count);
		case 'cosmetic':
			return content.cosmetics.get(reward.cosmeticId)?.name ?? 'Cosmetic';
		case 'signatureLook':
			return 'Signature look';
		case 'renown':
			return `+${whole(renownForBestRuns(state, reward.bestRuns))} Renown`;
		case 'itemChoice':
			return `${capitalize(reward.rarity)} item of your choice`;
	}
}

export function newsText(entry: TourNewsEntry, content: Content): string {
	switch (entry.type) {
		case 'contractFinished': {
			const contract = content.contracts.get(entry.contractId);
			return contract
				? `${contract.name} finished: +${marksText(marksOf(contract))}`
				: 'Contract finished';
		}
		case 'tourCupWon': {
			const season = content.seasons.get(entry.seasonId);
			if (season?.cup) return `${season.cup.name} won`;
			return season ? `${season.name} Tour cup won` : 'Tour cup won';
		}
		case 'freeCase':
			return `${caseText(content, entry.caseId, entry.count)} to open`;
		case 'tourItemChosen': {
			const { itemId, wear } = entry.copy;
			return `${content.items.get(itemId)?.name ?? 'Item'} is yours, wear ${wearText(wear)}`;
		}
		case 'tourReward': {
			const { reward } = entry;
			if (reward.kind === 'itemChoice') return `${capitalize(reward.rarity)} item to choose`;
			if (reward.kind === 'cosmetic') {
				const cosmetic = content.cosmetics.get(reward.cosmeticId);
				return cosmetic
					? `New ${COSMETIC_KIND_NAMES[cosmetic.kind].toLowerCase()}: ${cosmetic.name}`
					: 'New cosmetic';
			}
			if (reward.kind === 'signatureLook') return 'New signature look';
			if (reward.kind === 'cases') return 'Cases to open';
			// Not an amount, because the best circuit may have gone up since.
			const { bestRuns } = reward;
			return `Renown for ${bestRuns === 1 ? 'a full run' : `${bestRuns} full runs`} at your best circuit`;
		}
	}
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
