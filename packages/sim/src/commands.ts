import type { Content, Upgrade } from '@cscremental/content';
import { num, type Num } from './num.ts';
import { rollWeighted } from './rng.ts';
import { countOf, createRunState, type GameState } from './state.ts';
import { computeStats } from './stats.ts';

/** Everything a player can do. These are placeholders until the core loop is designed. */
export type Command =
	| { readonly type: 'manualAction' }
	| { readonly type: 'buyUpgrade'; readonly upgradeId: string }
	| { readonly type: 'openCase'; readonly caseId: string }
	| { readonly type: 'startNewRun' };

export type CommandResult =
	| { readonly ok: true; readonly state: GameState; readonly droppedItemId?: string }
	| { readonly ok: false; readonly reason: 'unknown-id' | 'too-expensive' | 'max-level' };

export function upgradeCost(upgrade: Upgrade, level: number): Num {
	return num(upgrade.costGrowth).pow(level).mul(upgrade.baseCost);
}

export function applyCommand(state: GameState, content: Content, command: Command): CommandResult {
	const { run, permanent } = state;

	switch (command.type) {
		case 'manualAction': {
			const money = run.money.add(computeStats(state, content).manualIncome);
			return { ok: true, state: { ...state, run: { ...run, money } } };
		}

		case 'buyUpgrade': {
			const upgrade = content.upgrades.get(command.upgradeId);
			if (!upgrade) return { ok: false, reason: 'unknown-id' };
			const level = countOf(run.upgradeLevels, upgrade.id);
			if (upgrade.maxLevel !== undefined && level >= upgrade.maxLevel) {
				return { ok: false, reason: 'max-level' };
			}
			const cost = upgradeCost(upgrade, level);
			if (run.money.lt(cost)) return { ok: false, reason: 'too-expensive' };
			return {
				ok: true,
				state: {
					...state,
					run: {
						...run,
						money: run.money.sub(cost),
						upgradeLevels: { ...run.upgradeLevels, [upgrade.id]: level + 1 },
					},
				},
			};
		}

		case 'openCase': {
			const opened = content.cases.get(command.caseId);
			if (!opened) return { ok: false, reason: 'unknown-id' };
			if (run.money.lt(opened.price)) return { ok: false, reason: 'too-expensive' };
			const roll = rollWeighted(permanent.rng, opened.drops);
			const { itemId } = roll.value;
			return {
				ok: true,
				droppedItemId: itemId,
				state: {
					run: { ...run, money: run.money.sub(opened.price) },
					permanent: {
						...permanent,
						rng: roll.rng,
						inventory: {
							...permanent.inventory,
							[itemId]: countOf(permanent.inventory, itemId) + 1,
						},
					},
				},
			};
		}

		case 'startNewRun':
			return { ok: true, state: { ...state, run: createRunState() } };
	}
}
