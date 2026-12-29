import type { Case, Content } from '@cscremental/content';
import { modifiedNumber } from '../modifiers.ts';
import { focusBonus, RANGE } from '../range/index.ts';
import type { FeatureRules, Rules } from '../rules.ts';
import { countOf, type GameState, type OwnedCopy } from '../state.ts';
import { hasTreeUnlock } from '../tree/index.ts';
import { dropCopies } from './drops.ts';
import { RANGE_CASES } from './numbers.ts';
import { casePrice, newestCase, newestNormalCase } from './price.ts';
import { caseStock } from './stock.ts';

export { dropChances, type DropChance } from './drops.ts';
export { RANGE_CASES, RESTOCK_SECONDS } from './numbers.ts';
export { casePrice, newestCase } from './price.ts';
export { caseStock, ticksUntilRestock } from './stock.ts';

export type CaseCommand =
	/** Adds to `unopenedCases`. It is `unavailable` for more than `caseStock`. */
	| { readonly type: 'buyCases'; readonly caseId: string; readonly count: number }
	/** More than one at a time needs the `bulkOpening` unlock. */
	| { readonly type: 'openCases'; readonly caseId: string; readonly count: number };

export type CaseEvent =
	| {
			readonly type: 'casesOpened';
			readonly caseId: string;
			/** As they dropped, in order. Items may combine them right after. */
			readonly copies: readonly OwnedCopy[];
	  }
	/** The free cases are in `unopenedCases` by then. */
	| {
			readonly type: 'freeCase';
			readonly caseId: string;
			readonly count: number;
			readonly reason: 'cup' | 'newBestCircuit' | 'range' | 'tour' | 'squad';
	  };

export const caseRules: FeatureRules<CaseCommand> = {
	commands: {
		buyCases: (state, { caseId, count }, rules) => {
			if (!rules.content.cases.has(caseId)) return 'unknown-id';
			if (!isPositiveCount(count)) return 'unavailable';
			const price = casePrice(state, rules.content, caseId, count);
			if (!price) return 'locked';
			if (count > (caseStock(state) ?? Infinity)) return 'unavailable';
			const { run } = state;
			if (run.money.lt(price)) return 'too-expensive';
			const paid = {
				...state,
				run: { ...run, money: run.money.sub(price), casesBought: run.casesBought + count },
			};
			return addRangeCases(addCases(paid, caseId, count), caseId, count, rules);
		},

		openCases: (state, { caseId, count }, { content, emit }) => {
			const lootCase = content.cases.get(caseId);
			if (!lootCase) return 'unknown-id';
			if (!isPositiveCount(count)) return 'unavailable';
			if (countOf(state.permanent.unopenedCases, caseId) < count) return 'unavailable';
			if (count > 1 && !hasTreeUnlock(state, content, 'bulkOpening')) return 'locked';
			return open(state, lootCase, count, content, emit);
		},
	},

	onEvent: (state, event, rules) => {
		if (event.type === 'cupWon') {
			const caseId = event.cupId && rules.content.cups.get(event.cupId)?.rewardCaseId;
			return caseId ? giveCases(state, caseId, 1, 'cup', rules) : state;
		}
		if (event.type === 'circuitWon' && event.isNewBest) {
			const lootCase = newestCase(state, rules.content);
			if (!lootCase) return state;
			// Circuits that the team skipped count too, once it wins one above them.
			return giveCases(state, lootCase.id, event.newCircuits, 'newBestCircuit', rules);
		}
		if (event.type === 'tourReward' && event.reward.kind === 'cases') {
			const caseId = event.reward.caseId ?? newestNormalCase(rules.content)?.id;
			return caseId ? giveCases(state, caseId, event.reward.count, 'tour', rules) : state;
		}
		if (event.type === 'squadScouted') {
			const lootCase = newestCase(state, rules.content);
			return lootCase ? giveCases(state, lootCase.id, event.count, 'squad', rules) : state;
		}
		return event.type === 'autoAscended' &&
			state.permanent.coachUnlocked &&
			state.permanent.coachEnabled
			? openWaitingCases(state, rules)
			: state;
	},
};

/** Extra cases from aiming right now, as a share of the others. The first run has none. */
export function rangeCaseShare(state: GameState, content: Content): number {
	if (state.permanent.ascensions === 0) return 0;
	const atFullFocus = modifiedNumber(state, content, 'rangeCases', RANGE_CASES.start);
	const focus = focusBonus(state, content) / RANGE.maxFocusBonus;
	return focus * Math.min(atFullFocus, RANGE_CASES.limit);
}

function open(
	state: GameState,
	lootCase: Case,
	count: number,
	content: Content,
	emit: Rules['emit'],
): GameState {
	const permanent = dropCopies(state, content, lootCase, count);
	const copies = permanent.inventory.slice(-count);
	emit({ type: 'casesOpened', caseId: lootCase.id, copies });
	return addCases({ ...state, permanent }, lootCase.id, -count);
}

/**
 * The Coach does this without the `bulkOpening` unlock, so that idle players keep improving. Cases
 * that content no longer has keep waiting.
 */
function openWaitingCases(state: GameState, { content, emit }: Rules): GameState {
	let next = state;
	for (const lootCase of content.cases.values()) {
		const count = countOf(next.permanent.unopenedCases, lootCase.id);
		if (count > 0) next = open(next, lootCase, count, content, emit);
	}
	return next;
}

function giveCases(
	state: GameState,
	caseId: string,
	count: number,
	reason: 'cup' | 'newBestCircuit' | 'tour' | 'squad',
	rules: Rules,
): GameState {
	rules.emit({ type: 'freeCase', caseId, count, reason });
	return addRangeCases(addCases(state, caseId, count), caseId, count, rules);
}

/** Call it for every case except those from aiming, which don't earn more of themselves. */
function addRangeCases(state: GameState, caseId: string, count: number, rules: Rules): GameState {
	const progress = state.permanent.rangeCaseProgress + count * rangeCaseShare(state, rules.content);
	const extra = Math.floor(progress);
	if (extra > 0) rules.emit({ type: 'freeCase', caseId, count: extra, reason: 'range' });
	const rangeCaseProgress = progress - extra;
	return addCases(
		{ ...state, permanent: { ...state.permanent, rangeCaseProgress } },
		caseId,
		extra,
	);
}

function addCases(state: GameState, caseId: string, change: number): GameState {
	const { permanent } = state;
	const { unopenedCases } = permanent;
	return {
		...state,
		permanent: {
			...permanent,
			unopenedCases: { ...unopenedCases, [caseId]: countOf(unopenedCases, caseId) + change },
		},
	};
}

function isPositiveCount(count: number): boolean {
	return Number.isSafeInteger(count) && count > 0;
}
