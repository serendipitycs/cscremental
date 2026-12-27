import type { Content, Effect } from '@cscremental/content';
import { num, type Num } from './num.ts';
import { countOf, type GameState } from './state.ts';

export interface Stats {
	/** Money per manual action. */
	readonly manualIncome: Num;
	/** Money per second. */
	readonly passiveIncome: Num;
}

const PLACEHOLDER_BASE = { manualIncome: 1, passiveIncome: 0 };

/**
 * Each stat is (base + all additions) * all multipliers. Ids missing from content do nothing.
 * The loadout has no effect yet, because item buffs are still being designed.
 */
export function computeStats(state: GameState, content: Content): Stats {
	const added = {
		manualIncome: num(PLACEHOLDER_BASE.manualIncome),
		passiveIncome: num(PLACEHOLDER_BASE.passiveIncome),
	};
	const multiplied = { manualIncome: num(1), passiveIncome: num(1) };

	const apply = (effects: readonly Effect[], times: number) => {
		for (const { stat, op, value } of effects) {
			if (op === 'add') added[stat] = added[stat].add(num(value).mul(times));
			else multiplied[stat] = multiplied[stat].mul(num(value).pow(times));
		}
	};

	for (const upgrade of content.upgrades.values()) {
		const level = countOf(state.run.upgradeLevels, upgrade.id);
		if (level > 0) apply(upgrade.effects, level);
	}
	for (const [id, level] of Object.entries(state.permanent.treeLevels)) {
		apply(content.tree.get(id)?.effects ?? [], level);
	}

	return {
		manualIncome: added.manualIncome.mul(multiplied.manualIncome),
		passiveIncome: added.passiveIncome.mul(multiplied.passiveIncome),
	};
}
