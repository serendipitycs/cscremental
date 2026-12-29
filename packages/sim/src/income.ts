import type { Content } from '@cscremental/content';
import { circuitMultiplier, sourceIncome } from './circuits/index.ts';
import { cupMultiplier } from './cups/index.ts';
import { itemPower } from './items/index.ts';
import { keepLatest } from './latest.ts';
import { activeModifiers, modifiedAmount } from './modifiers.ts';
import type { Num } from './num.ts';
import { focusBonus } from './range/index.ts';
import type { GameState } from './state.ts';
import { squadIncomeMultiplier } from './squad/income.ts';
import { seatIncome } from './team/index.ts';

/** Money per second, without the pay for single hits, which the range adds as they happen. */
export interface Income {
	/** Earned with or without the player. Closed-game income is a share of this. */
	readonly team: Num;
	/** What the Focus bar adds while the player is in. */
	readonly focus: Num;
}

export function incomePerSecond(state: GameState, content: Content): Income {
	const team = teamIncome(state, content);
	return { team, focus: team.mul(focusBonus(state, content)) };
}

/** Money per second from recruits and circuit sources. Only this gets the bonuses for cups. */
export const teamIncome = keepLatest(
	(state, content) => {
		const { recruits, sourceLevels, startCircuit, circuit, cupsWon } = state.run;
		return [
			content,
			recruits,
			sourceLevels,
			startCircuit,
			circuit,
			cupsWon,
			state.permanent.ascensions,
			itemPower(state, content),
			squadIncomeMultiplier(state, content),
			...activeModifiers(state, content),
		];
	},
	(state, content): Num =>
		seatIncome(state, content)
			.add(sourceIncome(state, content))
			.mul(cupMultiplier(state, content))
			.mul(circuitMultiplier(state, content))
			.mul(incomeMultiplier(state, content))
			.mul(squadIncomeMultiplier(state, content)),
);

/** What items, the tree and traits add to all income. The range's pay per hit gets it too. */
export function incomeMultiplier(state: GameState, content: Content): Num {
	return modifiedAmount(state, content, 'income', itemPower(state, content));
}
