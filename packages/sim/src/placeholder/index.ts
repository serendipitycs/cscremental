import type { Content, Upgrade } from '@cscremental/content';
import { incomeMultiplier } from '../income.ts';
import { num, type Num } from '../num.ts';
import { levelPrice } from '../price.ts';
import { rollWeighted } from '../rng.ts';
import type { FeatureRules } from '../rules.ts';
import { addCopy, countOf, createRunState, type GameState } from '../state.ts';
import { TICKS_PER_SECOND } from '../time.ts';

/** The rules of the test bench. The first playable deletes this folder and the old `upgrades`. */
export type PlaceholderCommand =
	| { readonly type: 'manualAction' }
	| { readonly type: 'buyUpgrade'; readonly upgradeId: string }
	/** Buys and opens at once. The real ones are `buyCases` and `openCases`. */
	| { readonly type: 'openCase'; readonly caseId: string }
	/** The real one is `ascend`. */
	| { readonly type: 'startNewRun' };

export const placeholderRules: FeatureRules<PlaceholderCommand> = {
	commands: {
		manualAction: (state, _, { content }) => {
			const money = state.run.money.add(computeStats(state, content).manualIncome);
			return { ...state, run: { ...state.run, money } };
		},

		buyUpgrade: (state, { upgradeId }, { content }) => {
			const { run } = state;
			const upgrade = content.upgrades.get(upgradeId);
			if (!upgrade) return 'unknown-id';
			const level = countOf(run.upgradeLevels, upgrade.id);
			if (upgrade.maxLevel !== undefined && level >= upgrade.maxLevel) return 'max-level';
			const cost = upgradeCost(upgrade, level);
			if (run.money.lt(cost)) return 'too-expensive';
			return {
				...state,
				run: {
					...run,
					money: run.money.sub(cost),
					upgradeLevels: { ...run.upgradeLevels, [upgrade.id]: level + 1 },
				},
			};
		},

		openCase: (state, { caseId }, { content, emit }) => {
			const { run, permanent } = state;
			const opened = content.cases.get(caseId);
			if (!opened) return 'unknown-id';
			if (run.money.lt(opened.price)) return 'too-expensive';
			const roll = rollWeighted(permanent.rng, opened.drops);
			const next = addCopy({ ...permanent, rng: roll.rng }, roll.value.itemId, {
				kind: 'case',
				caseId,
			});
			emit({ type: 'casesOpened', caseId, copies: next.inventory.slice(-1) });
			return { ...state, run: { ...run, money: run.money.sub(opened.price) }, permanent: next };
		},

		startNewRun: (state) => ({ ...state, run: createRunState() }),
	},

	onTick: (state, { content }) => {
		const { passiveIncome } = computeStats(state, content);
		const money = state.run.money.add(passiveIncome.div(TICKS_PER_SECOND));
		return { ...state, run: { ...state.run, money } };
	},
};

export interface Stats {
	/** Money per manual action. */
	readonly manualIncome: Num;
	/** Money per second. */
	readonly passiveIncome: Num;
}

export function upgradeCost(upgrade: Upgrade, level: number): Num {
	return levelPrice(upgrade.baseCost, upgrade.costGrowth, level);
}

/** Each stat is (base + all additions) * all multipliers. Ids missing from content do nothing. */
export function computeStats(state: GameState, content: Content): Stats {
	const added = { manualIncome: num(1), passiveIncome: num(0) };
	const multiplied = { manualIncome: num(1), passiveIncome: num(1) };

	for (const { id, effects } of content.upgrades.values()) {
		const level = countOf(state.run.upgradeLevels, id);
		if (level === 0) continue;
		for (const { stat, op, value } of effects) {
			if (op === 'add') added[stat] = added[stat].add(num(value).mul(level));
			else multiplied[stat] = multiplied[stat].mul(num(value).pow(level));
		}
	}

	const all = incomeMultiplier(state, content);
	return {
		manualIncome: added.manualIncome.mul(multiplied.manualIncome).mul(all),
		passiveIncome: added.passiveIncome.mul(multiplied.passiveIncome).mul(all),
	};
}
