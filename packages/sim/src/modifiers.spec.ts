import { describe, expect, it } from 'vitest';
import { content } from './content.fixture.ts';
import { modifiedAmount, modifiedNumber } from './modifiers.ts';
import { createGameState, type GameState } from './state.ts';

describe('modifiers', () => {
	const base = createGameState('seed');
	const recruit = {
		aliasId: 'alias-001',
		favouriteSlot: 'blade',
		traitId: 'closer',
		caliber: 1000,
		trainingLevel: 1,
	} as const;
	const state: GameState = {
		...base,
		run: {
			...base.run,
			upgradeLevels: { 'hit-pay': 2, 'hold-to-fire': 1, ghost: 5 },
			recruits: { ...base.run.recruits, entry: recruit, support: { ...recruit, traitId: 'ghost' } },
		},
		permanent: { ...base.permanent, treeLevels: { income: 3, 'range-cases': 5, ghost: 1 } },
	};

	it('counts every level from every source, and ignores unknown ids', () => {
		expect(modifiedAmount(state, content, 'hitPay', 10).toNumber()).toBeCloseTo(10 * 1.31 ** 2);
		expect(modifiedAmount(state, content, 'income', 1).toNumber()).toBe(8);
		expect(modifiedNumber(state, content, 'cupTime', 60)).toBeCloseTo(57);
		expect(modifiedNumber(state, content, 'rangeCases', 0.2)).toBeCloseTo(0.3);
	});

	it('leaves a stat alone that nothing changes', () => {
		expect(modifiedNumber(state, content, 'awayHours', 2)).toBe(2);
	});
});
