import type { Content, Modifier } from '@cscremental/content';
import { itemModifiers } from './items/index.ts';
import { num, type Num } from './num.ts';
import { aimUpgradeModifiers } from './range/index.ts';
import { traitModifiers } from './recruits/index.ts';
import type { GameState } from './state.ts';
import { treeModifiers } from './tree/index.ts';

/** A modifier from content with its level already counted in. */
export interface ActiveModifier {
	readonly stat: Modifier['stat'];
	readonly op: Modifier['op'];
	readonly value: Num;
}

/** Stats that grow without limit. All others stay small enough for a JavaScript number. */
export type AmountStat = 'hitPay' | 'income' | 'startingIncome' | 'cupFee';
export type NumberStat = Exclude<Modifier['stat'], AmountStat>;

/** Applies a modifier once per level. */
export function atLevel({ stat, op, value }: Modifier, level: number): ActiveModifier {
	return { stat, op, value: op === 'add' ? num(value).mul(level) : num(value).pow(level) };
}

/** By where they come from. Each list stays the same object until something in it changes. */
export function activeModifiers(state: GameState, content: Content): (readonly ActiveModifier[])[] {
	return [
		aimUpgradeModifiers(state, content),
		traitModifiers(state, content),
		itemModifiers(state, content),
		treeModifiers(state, content),
	];
}

/** (base + all additions) * all multipliers, from aim upgrades, traits, items and the tree. */
export function modifiedAmount(
	state: GameState,
	content: Content,
	stat: AmountStat,
	base: Num | number | string,
): Num {
	return modified(state, content, stat, base);
}

/** Like `modifiedAmount`, for the stats that are times, rates and shares. */
export function modifiedNumber(
	state: GameState,
	content: Content,
	stat: NumberStat,
	base: number,
): number {
	return modified(state, content, stat, base).toNumber();
}

function modified(
	state: GameState,
	content: Content,
	stat: Modifier['stat'],
	base: Num | number | string,
): Num {
	let added = num(base);
	let multiplied = num(1);
	for (const modifiers of activeModifiers(state, content)) {
		for (const modifier of modifiers) {
			if (modifier.stat !== stat) continue;
			if (modifier.op === 'add') added = added.add(modifier.value);
			else multiplied = multiplied.mul(modifier.value);
		}
	}
	return added.mul(multiplied);
}
